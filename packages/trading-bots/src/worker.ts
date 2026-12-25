import { randomUUID } from "node:crypto";
import { runBotOnce } from "./engine.js";
import type { BotRuntime, BotRunResult } from "./engine.js";
import type { AccountRiskState } from "./types.js";

export interface ReconciledOrder {
  clientOrderId: string;
  status: "FILLED" | "CANCELED" | "REJECTED";
  exchangeOrderId?: string;
}
export interface TradingReconciliation {
  account: AccountRiskState;
  terminalOrders: ReconciledOrder[];
}
export interface TradingVenueReconciler {
  /** Must read authoritative venue positions, balances/PnL and open orders. Throw on stale or partial data. */
  reconcile(accountKey: string): Promise<TradingReconciliation>;
}
export interface TradingWorkerBot {
  runtime: BotRuntime;
  symbols: string[];
  reconciler: TradingVenueReconciler;
}
export interface TradingWorkerOptions {
  enabled: boolean;
  mode: "paper" | "testnet" | "live";
  intervalMs: number;
  bots: TradingWorkerBot[];
  onCycle?: (results: BotRunResult[]) => void | Promise<void>;
  onError?: (error: unknown, botId?: string) => void;
}
export interface TradingWorkerCycle {
  startedAt: string;
  completedAt: string;
  results: BotRunResult[];
  skipped: Array<{ botId: string; reason: string }>;
}

/**
 * Single-process scheduler for a dedicated worker deployment.
 * It is deliberately fail-closed: every account must reconcile successfully
 * before a strategy can generate an order. It never overlaps cycles.
 */
export class TradingBotSupervisor {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private activeCycle: Promise<TradingWorkerCycle> | undefined;
  private stopping = false;
  private started = false;

  constructor(private readonly options: TradingWorkerOptions) {
    if (!Number.isInteger(options.intervalMs) || options.intervalMs < 5_000) {
      throw new Error("Trading worker intervalMs must be an integer of at least 5000.");
    }
    if (!options.bots.length) throw new Error("At least one trading bot must be configured.");
    if (options.mode === "live" && process.env.CORLEON_ENABLE_LIVE_TRADING !== "true") {
      throw new Error("Live automation requires CORLEON_ENABLE_LIVE_TRADING=true.");
    }
    if (options.mode === "live" && process.env.HYPERLIQUID_TESTNET !== "false") {
      throw new Error("Live automation requires HYPERLIQUID_TESTNET=false.");
    }
    for (const bot of options.bots) {
      if (!bot.runtime.riskStore || !bot.runtime.accountKey) {
        throw new Error(`Bot ${bot.runtime.botId} requires a durable riskStore and accountKey.`);
      }
      if (bot.runtime.mode !== options.mode) {
        throw new Error(`Bot ${bot.runtime.botId} mode does not match the worker mode.`);
      }
      if (!bot.symbols.length) throw new Error(`Bot ${bot.runtime.botId} has no configured symbols.`);
    }
  }

  async runCycle(): Promise<TradingWorkerCycle> {
    if (this.activeCycle) return this.activeCycle;
    this.activeCycle = this.executeCycle();
    try { return await this.activeCycle; }
    finally { this.activeCycle = undefined; }
  }

  private async executeCycle(): Promise<TradingWorkerCycle> {
    const startedAt = new Date().toISOString();
    const results: BotRunResult[] = [];
    const skipped: TradingWorkerCycle["skipped"] = [];
    if (!this.options.enabled) {
      return { startedAt, completedAt: new Date().toISOString(), results, skipped: this.options.bots.map(({ runtime }) => ({ botId: runtime.botId, reason: "Automated trading is disabled." })) };
    }

    // Reconcile once per account. Any failure blocks every bot sharing that account.
    const accountReady = new Map<string, boolean>();
    for (const bot of this.options.bots) {
      const accountKey = bot.runtime.accountKey!;
      if (accountReady.has(accountKey)) continue;
      try {
        const snapshot = await bot.reconciler.reconcile(accountKey);
        const store = bot.runtime.riskStore!;
        await store.updateAccountExposure({
          accountKey,
          openPositions: snapshot.account.openPositions,
          currentPositionNotional: snapshot.account.currentPositionNotional,
          realizedPnlToday: snapshot.account.realizedPnlToday,
          tradingHalted: snapshot.account.tradingHalted,
        });
        for (const order of snapshot.terminalOrders) await store.reconcileOrder(order);
        accountReady.set(accountKey, true);
      } catch (error) {
        accountReady.set(accountKey, false);
        skipped.push({ botId: bot.runtime.botId, reason: `Venue reconciliation failed; trading blocked: ${error instanceof Error ? error.message : "unknown error"}` });
        this.options.onError?.(error, bot.runtime.botId);
      }
    }

    for (const bot of this.options.bots) {
      const accountKey = bot.runtime.accountKey!;
      if (!accountReady.get(accountKey)) {
        if (!skipped.some((item) => item.botId === bot.runtime.botId)) skipped.push({ botId: bot.runtime.botId, reason: "Account reconciliation did not complete; fail-closed." });
        continue;
      }
      for (const symbol of bot.symbols) {
        if (this.stopping) break;
        try { results.push(await runBotOnce(bot.runtime, symbol)); }
        catch (error) { this.options.onError?.(error, bot.runtime.botId); }
      }
    }

    await this.options.onCycle?.(results);
    return { startedAt, completedAt: new Date().toISOString(), results, skipped };
  }

  start(): void {
    if (this.started) return;
    this.started = true;
    this.stopping = false;
    void this.tick();
  }

  private async tick(): Promise<void> {
    if (this.stopping) return;
    try { await this.runCycle(); }
    catch (error) { this.options.onError?.(error); }
    if (!this.stopping) this.timer = setTimeout(() => void this.tick(), this.options.intervalMs);
  }

  async stop(): Promise<void> {
    this.stopping = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    if (this.activeCycle) await this.activeCycle;
    this.started = false;
  }
}

export function tradingWorkerModeFromEnv(env: NodeJS.ProcessEnv = process.env): "paper" | "testnet" | "live" {
  const mode = env.CORLEON_AUTOTRADING_MODE ?? "paper";
  if (mode !== "paper" && mode !== "testnet" && mode !== "live") throw new Error("CORLEON_AUTOTRADING_MODE must be paper, testnet, or live.");
  if (mode === "live" && (env.CORLEON_ENABLE_LIVE_TRADING !== "true" || env.HYPERLIQUID_TESTNET !== "false")) {
    throw new Error("Live mode is locked. Explicitly configure mainnet and CORLEON_ENABLE_LIVE_TRADING=true.");
  }
  return mode;
}

export function createWorkerInstanceId(): string { return randomUUID(); }
