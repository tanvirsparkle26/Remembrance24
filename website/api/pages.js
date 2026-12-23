import { currentReading } from "lib/reading.js";
import { db } from "hatchable";

import { social } from "lib/social.js";
export const methods = ["GET"];
export const access = "public";
const base = "https://remembrance24.tanvir-hasan-5133.chatgpt.site";
const enc = new TextEncoder();
const hex = (buf) =>
  Array.from(new Uint8Array(buf), (v) => v.toString(16).padStart(2, "0")).join(
    "",
  );
export default async function (req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  // This route always acts as a visitor. Never forward a cookie or an email.
  res.setHeader("Access-Control-Allow-Origin","https://tanvirsparkle26.github.io");
  const q=req.query;
  const num=x=>Math.max(0,Math.min(2147483647,parseInt(x,10)||0));
  if(q.city==="Dhaka"||q.city==="Chattogram"){
    const cached=await db.query("SELECT places FROM mosque_cache WHERE city=$1",[q.city]);
    return res.json(cached.rows[0]?.places||[]);
  }
  if(q.op==="read"||q.op==="thread"){
    return social(res,null,{op:q.op,id:num(q.id),offset:num(q.offset),author:String(q.author||"").slice(0,100)});
  }
  if(q.op!=="state")return res.status(400).json({error:"Invalid request."});
  const payload={page:num(q.page),board:q.board?String(q.board).slice(0,100):null,
    members:q.members==="true",memberPage:num(q.memberPage),private:false};
  const { rows } = await db.query(
    "SELECT material FROM relay_identity WHERE id=1",
  );
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(rows[0].material),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sign = async (value) =>
    hex(await crypto.subtle.sign("HMAC", key, enc.encode(value)));
  async function readState() {
    const body = JSON.stringify({
      action:"state",
      payload,
      session:"",
      email:"",
      time: Date.now(),
      id: hex(crypto.getRandomValues(new Uint8Array(18))),
    });
    const result = await fetch(base + "/api/relay", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-r24": "1",
        "x-relay-proof": await sign(body),
      },
      body,
    });
    const reply = result.headers
      .get("content-type")
      ?.includes("application/json")
      ? await result.json()
      : { error: "Community service unavailable." };
    return { reply, result };
  }

  const {result,reply}=await readState();
  if(!result.ok || !reply.result || reply.result.user)
    return res.status(502).json({error:"Public data unavailable."});
  return res.json(currentReading(reply.result));
}
