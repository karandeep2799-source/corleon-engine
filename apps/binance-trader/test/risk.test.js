import test from "node:test";
import assert from "node:assert/strict";
import { sizeOrder,dailyLossBreached,clampQuantity } from "../src/risk.js";
test("risk sizing caps exposure by INR capital, per-trade risk and order ceiling",()=>{
 const quote=sizeOrder({equityUsdt:2000,price:60000,inrPerUsdt:85,maxCapitalInr:100000,riskInr:500,maxOrderQuoteUsdt:1000,stopLossPct:2,availableQuoteUsdt:2000});
 assert.equal(quote, (500/85)/0.02);
});
test("daily loss guard trips at configured threshold",()=>{assert.equal(dailyLossBreached(2000,2000),true);assert.equal(dailyLossBreached(1999,2000),false);});
test("quantity is rounded down to exchange step size",()=>{assert.equal(clampQuantity(1.239,0.01),1.23);});
