import { createHash } from "node:crypto";
import { ExchangeClient, HttpTransport, InfoClient } from "@nktkas/hyperliquid";
import { privateKeyToAccount } from "viem/accounts";
import type { ExecutionAdapter, OrderRequest, OrderResult } from "./types.js";

type HyperliquidConfig = {
  privateKey: `0x${string}`;
  accountAddress: `0x${string}`;
  testnet?: boolean;
  allowLiveTrading?: boolean;
  slippageBps?: number;
  expiresAfterMs?: number;
};

type PerpMeta = { universe: Array<{ name: string; szDecimals: number }> };
type OrderStatus = { resting?: { oid: number }; filled?: { totalSz: string; avgPx: string }; error?: string };
type ExchangeResponse = { status?: string; response?: { data?: { statuses?: OrderStatus[] } } };

const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;

function toCloid(clientOrderId: string): `0x${string}` {
  return `0x${createHash("sha256").update(clientOrderId).digest("hex").slice(0, 32)}`;
}

function decimalFloor(value: number, decimals: number): string {
  const factor = 10 ** decimals;
  const rounded = Math.floor((value + Number.EPSILON) * factor) / factor;
  if (!Number.isFinite(rounded) || rounded <= 0) throw new Error("Order quantity rounds to zero at venue precision.");
  return rounded.toFixed(decimals);
}

function formatPrice(value: number, szDecimals: number, side: "buy" | "sell"): string {
  if (!Number.isFinite(value) || value <= 0) throw new Error("Order price must be positive and finite.");
  // Hyperliquid perpetual prices support up to 5 significant figures and
  // at most (6 - szDecimals) decimal places.
  const maxDecimals = Math.max(0, 6 - szDecimals);
  const significant = Number(value.toPrecision(5));
  const factor = 10 ** maxDecimals;
  const rounded = (side === "buy" ? Math.floor(significant * factor) : Math.ceil(significant * factor)) / factor;
  if (!Number.isFinite(rounded) || rounded <= 0) throw new Error("Order price is invalid after venue precision rounding.");
  return rounded.toFixed(maxDecimals).replace(/(\.\d*?[1-9])0+$/, "$1").replace(/\.0+$/, "");
}

export class HyperliquidExecutionAdapter implements ExecutionAdapter {
  private readonly transport: HttpTransport;
  private readonly info: InfoClient;
  private readonly exchange: ExchangeClient;
  private readonly metadata: Promise<PerpMeta>;
  private readonly slippageBps: number;
  readonly accountAddress: `0x${string}`;

  constructor(private readonly config: HyperliquidConfig) {
    if (!ADDRESS_RE.test(config.accountAddress)) throw new Error("A valid Hyperliquid master account address is required.");
    this.accountAddress = config.accountAddress;
    if (!/^0x[0-9a-fA-F]{64}$/.test(config.privateKey)) throw new Error("A valid server-side agent wallet private key is required.");
    if (!config.testnet && config.allowLiveTrading !== true) {
      throw new Error("Mainnet execution requires allowLiveTrading=true.");
    }
    this.slippageBps = config.slippageBps ?? 30;
    if (!Number.isFinite(this.slippageBps) || this.slippageBps <= 0 || this.slippageBps > 500) {
      throw new Error("slippageBps must be greater than 0 and no more than 500.");
    }
    this.transport = new HttpTransport({ isTestnet: config.testnet ?? true, timeout: 10_000 });
    this.info = new InfoClient({ transport: this.transport });
    this.exchange = new ExchangeClient({
      transport: this.transport,
      wallet: privateKeyToAccount(config.privateKey),
      signatureChainId: "0xa4b1",
      defaultExpiresAfter: () => Date.now() + (config.expiresAfterMs ?? 15_000),
    });
    this.metadata = this.info.meta() as Promise<PerpMeta>;
  }

  async submitOrder(order: OrderRequest): Promise<OrderResult> {
    if (order.mode === "paper") throw new Error("Paper orders must use PaperExecutionAdapter; refusing to submit them to an exchange.");
    if (order.mode === "testnet" && (this.config.testnet ?? true) !== true) throw new Error("Testnet order mode requires a testnet transport.");
    if (order.mode === "live" && (this.config.testnet ?? true) !== false) throw new Error("Live order mode requires a mainnet transport.");
    if (order.mode === "live" && this.config.allowLiveTrading !== true) throw new Error("Live trading is not explicitly enabled for this adapter.");
    if (!order.clientOrderId || order.clientOrderId.length > 200) throw new Error("A valid clientOrderId is required.");
    if (!Number.isFinite(order.quantity) || order.quantity <= 0) throw new Error("Order quantity must be positive.");
    if (!Number.isFinite(order.referencePrice) || order.referencePrice <= 0) throw new Error("Reference price must be positive.");

    const meta = await this.metadata;
    const asset = meta.universe.findIndex((item) => item.name === order.symbol);
    if (asset < 0) throw new Error(`Unknown Hyperliquid perpetual symbol: ${order.symbol}`);
    const instrument = meta.universe[asset];
    const size = decimalFloor(order.quantity, instrument.szDecimals);
    const slippage = this.slippageBps / 10_000;
    const limitPrice = order.referencePrice * (order.side === "buy" ? 1 + slippage : 1 - slippage);
    const price = formatPrice(limitPrice, instrument.szDecimals, order.side);

    // IOC bounds execution price. Do not retry: a network timeout can occur
    // after the venue accepted the order, so reconcile by cloid first.
    const response = await this.exchange.order({
      orders: [{
        a: asset,
        b: order.side === "buy",
        p: price,
        s: size,
        r: order.reduceOnly ?? false,
        t: { limit: { tif: "Ioc" } },
        c: toCloid(order.clientOrderId),
      }],
      grouping: "na",
    }) as ExchangeResponse;

    const status = response.response?.data?.statuses?.[0];
    if (response.status !== "ok" || !status) {
      throw new Error("Hyperliquid returned an ambiguous order response; reconcile by client order ID before retrying.");
    }
    if (status.error) {
      return { accepted: false, status: "rejected", message: status.error };
    }
    const orderId = status.resting?.oid ?? undefined;
    if (status.filled) {
      return { accepted: true, orderId: orderId ? String(orderId) : undefined, status: "accepted", message: `IOC order filled ${status.filled.totalSz} at average ${status.filled.avgPx}.` };
    }
    if (status.resting) {
      return { accepted: true, orderId: String(status.resting.oid), status: "accepted", message: "Order accepted and resting at the venue." };
    }
    return { accepted: false, status: "rejected", message: "Venue did not confirm an accepted or filled order." };
  }
}

export function createHyperliquidExecutionAdapterFromEnv(): HyperliquidExecutionAdapter {
  const privateKey = process.env.HYPERLIQUID_AGENT_PRIVATE_KEY;
  const accountAddress = process.env.HYPERLIQUID_ACCOUNT_ADDRESS;
  if (!privateKey || !accountAddress) throw new Error("HYPERLIQUID_AGENT_PRIVATE_KEY and HYPERLIQUID_ACCOUNT_ADDRESS must be configured server-side.");
  const testnet = process.env.HYPERLIQUID_TESTNET !== "false";
  const allowLiveTrading = process.env.CORLEON_ENABLE_LIVE_TRADING === "true";
  return new HyperliquidExecutionAdapter({
    privateKey: privateKey as `0x${string}`,
    accountAddress: accountAddress as `0x${string}`,
    testnet,
    allowLiveTrading,
    slippageBps: Number(process.env.HYPERLIQUID_MAX_SLIPPAGE_BPS ?? "30"),
  });
}
