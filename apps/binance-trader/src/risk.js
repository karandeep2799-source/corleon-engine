export function sizeOrder({equityUsdt, price, inrPerUsdt, maxCapitalInr, riskInr, maxOrderQuoteUsdt, stopLossPct, availableQuoteUsdt}) {
  for (const n of [equityUsdt,price,inrPerUsdt,maxCapitalInr,riskInr,maxOrderQuoteUsdt,stopLossPct,availableQuoteUsdt]) {
    if (!Number.isFinite(n) || n <= 0) throw new Error("Invalid risk sizing input");
  }
  const capitalCapUsdt=maxCapitalInr/inrPerUsdt;
  const riskBudgetUsdt=riskInr/inrPerUsdt;
  const stopFraction=stopLossPct/100;
  const byRisk=riskBudgetUsdt/stopFraction;
  const quote=Math.min(equityUsdt,capitalCapUsdt,maxOrderQuoteUsdt,availableQuoteUsdt,byRisk);
  return Math.max(0,quote);
}
export function dailyLossBreached(realizedLossInr, limitInr) {
  return realizedLossInr >= limitInr;
}
export function clampQuantity(quantity, stepSize) {
  const decimals=Math.max(0,(String(stepSize).split(".")[1]||"").replace(/0+$/,"").length);
  return Number((Math.floor(quantity/stepSize)*stepSize).toFixed(decimals));
}
