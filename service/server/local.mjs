import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
import { sqlite } from "./sqlite.mjs";
import worker from "../dist/server/index.js";
mkdirSync(".local", { recursive: true });
const env = {
  ...process.env,
  DB: sqlite(".local/remembrance.sqlite"),
};
if (process.env.LOCAL_MAIL === "console")
  env.mail = async (e, link) => console.info("Local email:", e, link);
createServer(async (req, res) => {
  try {
    const headers = new Headers(req.headers);
    headers.delete("cf-connecting-ip");
    headers.set("cf-connecting-ip", req.socket.remoteAddress);
    const origin = "http://" + req.headers.host;
    if (
      headers.get("origin") &&
      new URL(headers.get("origin")).host === req.headers.host
    )
      headers.set("origin", origin);
    const request = new Request(origin + req.url, {
      method: req.method,
      headers,
      body: req.method === "POST" ? req : undefined,
      duplex: "half",
    });
    const reply = await worker.fetch(request, env);
    res.writeHead(reply.status, Object.fromEntries(reply.headers));
    res.end(Buffer.from(await reply.arrayBuffer()));
  } catch (e) {
    console.error(e);
    res.writeHead(500);
    res.end();
  }
}).listen(
  Number(option("--port") || process.env.PORT || 3000),
  option("--host") || "0.0.0.0",
  () => console.log("Remembrance24 ready"),
);
function option(key) {
  const i = process.argv.indexOf(key);
  return i < 0 ? undefined : process.argv[i + 1];
}
