import { createServer } from "node:http";
import { loadConfig } from "./config.js";
import { existsSync } from "node:fs";
import { join } from "node:path";
const config=loadConfig();
const server=createServer((req,res)=>{
  if (req.url==="/health" && req.method==="GET") {
    if (config.healthToken && req.headers.authorization!==`Bearer ${config.healthToken}`) { res.writeHead(401); return res.end(); }
    res.writeHead(200,{"content-type":"application/json","cache-control":"no-store"});
    return res.end(JSON.stringify({status:"ok",service:"corleon-binance-trader",liveEnabled:config.liveEnabled,capitalCeilingInr:config.maxCapitalInr,execution:"worker-process-required"}));
  }
  res.writeHead(404,{"content-type":"application/json"}); res.end(JSON.stringify({error:"not_found"}));
});
server.listen(config.port,config.host,()=>console.log(`Health endpoint listening on ${config.host}:${config.port}`));
