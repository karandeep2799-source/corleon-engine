import { createHmac } from "node:crypto";
export class BinanceClient {
  constructor({ apiKey, apiSecret, baseUrl }) { this.apiKey=apiKey; this.secret=apiSecret; this.baseUrl=baseUrl; }
  async request(method, path, params={}, signed=false) {
    const p = { ...params };
    if (signed) {
      p.timestamp = Date.now();
      p.recvWindow = 5000;
      const query = new URLSearchParams(p).toString();
      p.signature = createHmac("sha256", this.secret).update(query).digest("hex");
    }
    const query = new URLSearchParams(p).toString();
    const url = this.baseUrl + path + (query ? "?" + query : "");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(url, { method, headers: this.apiKey ? { "X-MBX-APIKEY": this.apiKey } : {}, signal: controller.signal });
      const body = await response.json();
      if (!response.ok) throw new Error(`Binance ${response.status}: ${body.msg || JSON.stringify(body)}`);
      return body;
    } finally { clearTimeout(timeout); }
  }
  exchangeInfo(symbol) { return this.request("GET","/api/v3/exchangeInfo",{symbol}); }
  klines(symbol, interval="1h", limit=220) { return this.request("GET","/api/v3/klines",{symbol,interval,limit}); }
  price(symbol) { return this.request("GET","/api/v3/ticker/bookTicker",{symbol}); }
  account() { return this.request("GET","/api/v3/account",{},true); }
  order(params) { return this.request("POST","/api/v3/order",params,true); }
  myTrades(symbol, startTime) { return this.request("GET","/api/v3/myTrades",{symbol,startTime,limit:1000},true); }
}
