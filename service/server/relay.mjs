import { check } from "./security.mjs";
const enc = new TextEncoder();
export async function relay(req, raw, env, db, now) {
  const proof = req.headers.get("x-relay-proof") || "";
  check(
    env.RELAY_KEY && /^[0-9a-f]{64}$/.test(proof),
    "Service identity unavailable.",
    403,
  );
  const sig = Uint8Array.from(proof.match(/../g), (h) => parseInt(h, 16));
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(env.RELAY_KEY),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  check(
    await crypto.subtle.verify("HMAC", key, sig, enc.encode(raw)),
    "Service identity invalid.",
    403,
  );
  const { payload, action, time, email, session, id } = JSON.parse(raw);
  check(
    Math.abs(time - now) < 90000 &&
      typeof payload === "object" &&
      payload &&
      /^[a-z-]{2,38}$/.test(action),
    "Request expired. Please try again.",
    400,
  );
  if (action.startsWith("email-")) {
    check(
      email && email === payload.email?.trim().toLowerCase(),
      "Email verification required.",
      403,
    );
    const used = await db.first(
      "INSERT OR IGNORE INTO throttle VALUES (?,1,?) RETURNING n",
      "proof:" + id,
      now + 200000,
    );
    check(used, "Code already used.", 409);
  }
  const headers = new Headers();
  if (/^[0-9a-f]{64}$/.test(session)) headers.set("Cookie", "r24=" + session);
  // The gateway has a shared egress IP. Throttle individual email destinations separately.
  headers.set("cf-connecting-ip", "gateway:" + (session || "public"));
  return { b: payload, a: action, verifiedEmail: email, req: { headers } };
}
