import { currentReading } from "lib/reading.js";
import { auth, db, events } from "hatchable";

import { social } from "lib/social.js";
export const methods = ["POST"];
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
  const origin = req.headers.origin;
  if (
    req.headers["x-r24"] !== "1" ||
    (origin &&
      !/^https:\/\/remembrance24(?:-draft)?\.hatchable\.site$/.test(origin))
  )
    return res.status(403).json({ error: "Invalid origin." });
  if (req.headers["sec-fetch-site"] === "cross-site" || req.headers["sec-fetch-site"] === "same-site")
    return res.status(403).json({ error: "Invalid request context." });
  const { action, payload } = req.body || {};
  if (
    typeof action !== "string" ||
    !"state login logout email-register email-verify email-reset change-password new-recovery recover verify reset-password delete resend forgot preferences contact join leave increment reset admin admin-check admin-message admin-content admin-group admin-user admin-settings admin-photo admin-email-test admin-email-confirm admin-email-connect admin-email-disable feed"
      .split(" ")
      .includes(action) ||
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload) ||
    JSON.stringify(payload).length >
      (action === "admin-photo" ? 2050000 : 64000)
  )
    return res.status(400).json({ error: "Invalid request." });
  if (
    payload.email !== undefined &&
    (typeof payload.email !== "string" ||
      /@mobile\.invalid$/i.test(payload.email.trim()))
  )
    return res.status(400).json({ error: "Enter your own email address." });
  let email = "";
  if (["email-register", "email-reset", "email-verify"].includes(action)) {
    const who = await auth.getUser(req);
    email = who?.email?.trim().toLowerCase();
    if (!email || email !== payload.email?.trim().toLowerCase())
      return res
        .status(403)
        .json({ error: "Verify the email code and try again." });
  }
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
  const cookie =
    (req.headers.cookie || "").match(/(?:^|; *)r24=([0-9a-f]{64})/)?.[1] || "";
  const sign = async (value) =>
    hex(await crypto.subtle.sign("HMAC", key, enc.encode(value)));
  async function relay(action, payload, email = "", session = cookie) {
    const body = JSON.stringify({
      action,
      payload,
      session,
      email,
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
  if (action === "feed") {
    const user = cookie ? (await relay("state", {})).reply.result?.user : null;
    return social(res, user, payload);
  }

  const owner =
    cookie && ["preferences", "delete"].includes(action)
      ? (await relay("state", {})).reply.result?.user
      : null;
  const data = await relay(action,payload,email);
  const { result, reply } = data;
  if (result.ok && owner) {
    if (action === "delete")
      await db.query("DELETE FROM authors WHERE id=$1", [owner.id]);
    if (action === "preferences") {
      const u = (await relay("state", {})).reply.result?.user;
      if (u)
        await db.query("UPDATE authors SET label=$2 WHERE id=$1", [
          u.id,
          u.anon ? u.id : u.display || u.id,
        ]);
    }
  }
  if (reply.cookie !== undefined) {
    const matched = reply.cookie.match(/^([a-f0-9]{64})?;/);
    if (matched)
      res.setHeader(
        "Set-Cookie",
        "r24=" +
          (matched[1] || "") +
          "; Path=/; HttpOnly; Secure; SameSite=Lax" +
          (reply.cookie.includes("Max-Age=")
            ? matched[1]
              ? "; Max-Age=2592000"
              : "; Max-Age=0"
            : ""),
      );
  }
  if (
    result.ok &&
    [
      "increment",
      "reset",
      "join",
      "leave",
      "admin-content",
      "admin-settings",
      "admin-group",
      "admin-photo",
      "delete",
    ].includes(action)
  ) {
    try {
      await events.publish("community", "updated", {});
    } catch {}
  }
  return res.status(result.status).json(
    currentReading(reply.result) ||
      (reply.error ? { error: reply.error } : null) || {
        error: "The community service could not accept this request.",
      },
  );
}
