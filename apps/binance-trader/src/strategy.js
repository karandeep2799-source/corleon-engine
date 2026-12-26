export function ema(values, period) {
  if (values.length < period) return null;
  const k=2/(period+1);
  let value=values.slice(0,period).reduce((a,b)=>a+b,0)/period;
  for (const next of values.slice(period)) value=next*k+value*(1-k);
  return value;
}
export function evaluateSignal(klines) {
  // Ignore the currently forming candle; act only on closed candles.
  const closed=klines.slice(0,-1);
  const closes=closed.map(k=>Number(k[4]));
  if (closes.length < 200) return { action:"HOLD", reason:"Insufficient closed candles" };
  const fast=ema(closes,20), slow=ema(closes,50), trend=ema(closes,200);
  const previousFast=ema(closes.slice(0,-1),20), previousSlow=ema(closes.slice(0,-1),50);
  const price=closes.at(-1);
  if (![fast,slow,trend,previousFast,previousSlow,price].every(Number.isFinite)) return {action:"HOLD",reason:"Invalid indicators"};
  if (fast < slow || price < trend) return {action:"EXIT",reason:"Trend filter no longer supports long position",price};
  if (previousFast <= previousSlow && fast > slow && price > trend) return {action:"BUY",reason:"EMA20 crossed above EMA50 with EMA200 trend confirmation",price};
  return {action:"HOLD",reason:"No confirmed entry",price};
}
