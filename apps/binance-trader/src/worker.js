import { mkdir, readFile, appendFile } from "node:fs/promises";
import { join } from "node:path";
import { loadConfig } from "./config.js";
import { BinanceClient } from "./binance.js";
import { evaluateSignal } from "./strategy.js";
import { sizeOrder, dailyLossBreached, clampQuantity } from "./risk.js";

const config=loadConfig();
const client=new BinanceClient(config);
await mkdir(config.stateDir,{recursive:true});
const ledgerPath=join(config.stateDir,"trades.jsonl");
let stopped=false;
let busy=false;
const positions=new Map();
const log=(event,data={})=>appendFile(ledgerPath,JSON.stringify({at:new Date().toISOString(),event,...data})+"\n");
async function restoreState() {
  let rows=[];
  try { rows=(await readFile(ledgerPath,"utf8")).trim().split("\n").filter(Boolean).map(x=>JSON.parse(x)); }
  catch(error) { if (error.code!=="ENOENT") throw new Error("Trade ledger is unreadable; refusing to trade"); }
  for (const symbol of config.symbols) {
    const events=rows.filter(x=>x.symbol===symbol && (x.event==="opened"||x.event==="closed"));
    const last=events.at(-1);
    if (last?.event==="opened") positions.set(symbol,{entry:Number(last.entry),qty:Number(last.qty),costUsdt:Number(last.costUsdt),openedAt:Date.parse(last.at)});
  }
  const account=await client.account();
  for (const symbol of config.symbols) {
    const base=symbol.replace(/USDT$/,"");
    const asset=account.balances.find(x=>x.asset===base);
    const held=Number(asset?.free||0)+Number(asset?.locked||0);
    if (held>0 && !positions.has(symbol)) {
      stopped=true;
      await log("reconciliation-halt",{symbol,held,reason:"Exchange balance exists without a matching open ledger position"});
    }
  }
}
async function ledgerToday() {
  try {
    const rows=(await readFile(ledgerPath,"utf8")).trim().split("\n").filter(Boolean).map(x=>JSON.parse(x));
    const day=new Date().toISOString().slice(0,10);
    return rows.filter(x=>x.at?.slice(0,10)===day && x.event==="closed").reduce((s,x)=>s+Math.max(0,-Number(x.pnlInr||0)),0);
  } catch(error) {
    if (error.code==="ENOENT") return 0;
    throw new Error("Daily trade ledger is unreadable; loss guard cannot be verified");
  }
}
async function rules(symbol) {
  const info=await client.exchangeInfo(symbol);
  const item=info.symbols?.[0];
  if (!item || item.status!=="TRADING" || item.isSpotTradingAllowed===false) throw new Error(`${symbol} is not tradable on Spot`);
  const filters=Object.fromEntries(item.filters.map(f=>[f.filterType,f]));
  return {step:Number(filters.LOT_SIZE?.stepSize||filters.MARKET_LOT_SIZE?.stepSize),minQty:Number(filters.LOT_SIZE?.minQty||0),minNotional:Number(filters.NOTIONAL?.minNotional||filters.MIN_NOTIONAL?.minNotional||config.minNotional)};
}
async function freeBalance(asset) {
  const a=(await client.account()).balances.find(x=>x.asset===asset);
  return Number(a?.free||0);
}
async function tradeSymbol(symbol) {
  const klines=await client.klines(symbol);
  const last=Number(klines.at(-2)?.[6]);
  if (!last || Date.now()-last>config.maxDataAgeMs) throw new Error(`Stale market data for ${symbol}`);
  const signal=evaluateSignal(klines);
  const pos=positions.get(symbol);
  const ruleset=await rules(symbol);
  const base=symbol.replace(/USDT$/,""), quote="USDT";
  const price=Number((await client.price(symbol)).askPrice);
  if (!Number.isFinite(price)||price<=0) throw new Error("Invalid ask price");
  if (pos) {
    const stop=pos.entry*(1-config.stopLossPct/100), target=pos.entry*(1+config.takeProfitPct/100);
    if (price<=stop || price>=target || signal.action==="EXIT") {
      if (!config.liveEnabled) return;
      const free=await freeBalance(base);
      const qty=clampQuantity(Math.min(pos.qty,free),ruleset.step);
      if (qty<ruleset.minQty || qty*price<ruleset.minNotional) throw new Error("Position below exchange minimum; manual review required");
      const result=await client.order({symbol,side:"SELL",type:"MARKET",quantity:qty.toFixed(8),newOrderRespType:"FULL"});
      const executed=Number(result.executedQty), proceeds=Number(result.cummulativeQuoteQty);
      const pnlUsdt=proceeds-pos.costUsdt;
      const pnlInr=pnlUsdt*config.inrPerUsdt;
      positions.delete(symbol);
      await log("closed",{symbol,qty:executed,pnlInr,pnlUsdt,reason:price<=stop?"stop-loss":price>=target?"take-profit":signal.reason,orderId:result.orderId});
      return;
    }
    return;
  }
  if (signal.action!=="BUY" || !config.liveEnabled) return;
  if (positions.size>=config.maxPositions) return;
  const loss=await ledgerToday();
  if (dailyLossBreached(loss,config.maxDailyLossInr)) { stopped=true; await log("daily-loss-stop",{lossInr:loss}); return; }
  const equity=await freeBalance(quote);
  const quoteAmount=sizeOrder({equityUsdt:equity,price,inrPerUsdt:config.inrPerUsdt,maxCapitalInr:config.maxCapitalInr,riskInr:config.riskPerTradeInr,maxOrderQuoteUsdt:config.maxOrderQuoteUsdt,stopLossPct:config.stopLossPct,availableQuoteUsdt:equity});
  if (quoteAmount<Math.max(config.minNotional,ruleset.minNotional)) return;
  const book=await client.price(symbol);
  const ask=Number(book.askPrice), bid=Number(book.bidPrice);
  if (!ask||!bid||(ask-bid)/ask*10000>config.maxSlippageBps) throw new Error("Spread exceeds configured slippage guard");
  const result=await client.order({symbol,side:"BUY",type:"MARKET",quoteOrderQty:quoteAmount.toFixed(2),newOrderRespType:"FULL"});
  const qty=Number(result.executedQty), cost=Number(result.cummulativeQuoteQty);
  if (!qty||!cost) throw new Error("Buy order returned no confirmed fill; reconcile account before retrying");
  positions.set(symbol,{entry:cost/qty,qty,costUsdt:cost,openedAt:Date.now()});
  await log("opened",{symbol,qty,entry:cost/qty,costUsdt:cost,orderId:result.orderId,reason:signal.reason});
}
async function cycle() {
  if (busy||stopped) return;
  busy=true;
  try {
    for (const symbol of config.symbols) {
      if (stopped) break;
      try { await tradeSymbol(symbol); }
      catch(error) { await log("symbol-error",{symbol,error:String(error)}); console.error(symbol,error.message); }
    }
  } finally { busy=false; }
}
process.on("SIGTERM",()=>{stopped=true;});
process.on("SIGINT",()=>{stopped=true;});
if (config.liveEnabled) await restoreState();
await log("worker-started",{liveEnabled:config.liveEnabled,symbols:config.symbols,capitalCapInr:config.maxCapitalInr});
console.log(`Corleon trader started. Live execution: ${config.liveEnabled ? "ENABLED" : "DISABLED"}`);
await cycle();
setInterval(cycle,config.pollMs);
