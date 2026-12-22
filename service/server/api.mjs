import { relay } from "./relay.mjs";
import { mailConfigured, record } from "./mail.mjs";
import {
  access,
  settings,
  period,
  groups,
  standings,
  profile,
  chosen,
} from "./data.mjs";
import { authenticate, account, check, str, limit } from "./auth.mjs";

import { admin } from "./admin.mjs";
async function processAction(ctx) {
  const { a, b, now, db, user, cfg, clock } = ctx;
  const { day, label } = clock,
    uid = user?.id || "";
  if (
    [
      "register",
      "email-register",
      "email-verify",
      "email-reset",
      "change-password",
      "new-recovery",
      "recover",
      "verify",
      "login",
      "logout",
      "delete",
      "resend",
      "forgot",
      "reset-password",
    ].includes(a)
  )
    return account(ctx);
  if (a.startsWith("admin")) return admin(ctx);
  if (a === "state") {
    const list = await groups(db, uid, day, !!user?.admin);
    const result = {
      auth: { mail: mailConfigured(ctx.env, cfg), codes: !!ctx.gateway },
      user,
      groups: list,
      clock,
      zone: cfg.zone,
      window: cfg.window,
      countdown: cfg.countdown,
    };
    if (b.board) {
      const cid = b.board === "all" ? "" : str(b.board);
      check(!cid || list.some((c) => c.id === cid), "Unknown community.", 404);
      const page = Math.min(100000, Math.max(0, Math.floor(+b.page || 0)));
      result.board = await standings(db, cid, day, page, uid, cfg.window);
      if (cid && b.members)
        result.members = await db.all(
          `SELECT CASE WHEN u.anon THEN u.id ELSE u.display END name,coalesce(t.count,0) score
 FROM memberships m JOIN users u ON m.uid=u.id LEFT JOIN totals t ON t.uid=m.uid AND t.day=? AND m.cid=t.cid
 WHERE m.cid=? AND m.active=1 AND u.suspended=0 ORDER BY name LIMIT 31 OFFSET ?`,
          day,
          cid,
          Math.max(0, Math.floor(+b.memberPage || 0)) * 30,
        );
    }
    if (uid && b.private)
      result.personal = await profile(db, uid, day, cfg.window);
    return result;
  }
  check(uid, "Sign in to continue.", 401);
  await limit(db, uid, a === "increment" ? 900 : 180, now);
  if (a === "preferences") {
    const display = str(b.display, 60);
    check(!display.includes("@"), "Please keep email addresses private.");
    await db.run(
      "UPDATE users SET display=?,anon=? WHERE id=?",
      display,
      +!!b.anon,
      uid,
    );
    return { ok: true };
  }
  if (a === "contact") {
    await limit(db, "msg:" + uid, 3, now);
    await db.run(
      "INSERT INTO messages(id,uid,body,at) VALUES (?,?,?,?)",
      crypto.randomUUID(),
      uid,
      str(b.body, 2000),
      now,
    );
    return { ok: true };
  }
  const cid = str(b.cid);
  const group = await db.first(
    "SELECT * FROM communities WHERE id=? AND active=1",
    cid,
  );
  check(group, "This community is unavailable.", 404);
  if (a === "join" || a === "leave") {
    await db.batch(
      [
        "INSERT INTO memberships VALUES (?,?,?,?) ON CONFLICT(uid,cid) DO UPDATE SET active=excluded.active",
        uid,
        cid,
        day,
        +(a === "join"),
      ],
      ["INSERT INTO audit VALUES (?,?,?,?,?)", uid, a, cid, "", now],
    );
    return { ok: true };
  }
  check(["increment", "reset"].includes(a));
  check(
    b.day === day,
    "The challenge day changed. This tap cannot be applied to the new day.",
    409,
  );
  check(b.uid === uid, "This tap belongs to a different account.", 403);
  const op = str(b.op);
  check(/^[a-z0-9-]{36}$/i.test(op));
  const nonce = crypto.randomUUID();
  // D1 batch runs as a single transaction. Only the first attempt owns this nonce.
  const [event, update, summary] = await db.batch(
    [
      `INSERT INTO events(op,uid,cid,day,action,amount,at,nonce,reading,version)
 SELECT ?,m.uid,c.id,?,?,CASE WHEN ?='reset' THEN -coalesce(t.count,0) ELSE 1 END,?,?,r.id,r.version
 FROM memberships m JOIN communities c ON m.cid=c.id JOIN users u ON u.id=m.uid
 LEFT JOIN totals t ON t.uid=m.uid AND t.cid=m.cid AND t.day=?
 LEFT JOIN content r ON r.id=${chosen}
 WHERE m.uid=? AND m.cid=? AND m.active=1 AND c.active=1 AND u.suspended=0 AND EXISTS(SELECT 1 FROM sessions WHERE token=? AND uid=m.uid)
 ON CONFLICT(op) DO NOTHING`,
      op,
      day,
      a,
      a,
      now,
      nonce,
      day,
      uid,
      cid,
      ctx.token,
    ],
    [
      `INSERT INTO totals(uid,cid,day,label,count,updated)
 SELECT uid,cid,day,?,max(0,amount),at FROM events WHERE op=? AND nonce=?
 ON CONFLICT(uid,cid,day) DO UPDATE SET count=CASE WHEN ?='reset' THEN 0 ELSE totals.count+1 END,updated=excluded.updated`,
      label,
      op,
      nonce,
      a,
    ],
    [
      `SELECT t.count mine,(SELECT sum(count) FROM totals WHERE day=t.day AND cid=t.cid) total
 FROM totals t JOIN events e ON e.uid=t.uid AND e.cid=t.cid AND e.day=t.day
 WHERE e.op=? AND e.uid=? AND e.cid=? AND e.day=? AND e.action=?`,
      op,
      uid,
      cid,
      day,
      a,
    ],
  );
  check(summary.results[0], "Join this community before counting.", 403);
  return summary.results[0];
}
export default async function api(req, env, now = Date.now()) {
  const url = new URL(req.url),
    db = access(env.DB);
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  let gateway = false;
  try {
    if (url.pathname.startsWith("/api/photo/")) {
      const photo = await db.first(
        "SELECT mime,data FROM photos WHERE category=?",
        url.pathname.split("/").pop(),
      );
      return photo
        ? new Response(photo.data, {
            headers: {
              "Content-Type": photo.mime,
              "X-Content-Type-Options": "nosniff",
              "Cache-Control": "max-age=120",
            },
          })
        : new Response(null, { status: 404 });
    }
    check(
      req.method === "POST" &&
        req.headers.get("content-type") === "application/json" &&
        req.headers.get("x-r24") === "1",
      "Invalid request.",
      403,
    );
    check(
      !req.headers.get("origin") || req.headers.get("origin") === url.origin,
      "Invalid origin.",
      403,
    );
    let a = url.pathname.slice(5);
    const max = ["admin-photo", "relay"].includes(a) ? 2100000 : 64000;
    check(+(req.headers.get("content-length") || 0) <= max);
    const raw = await req.text();
    check(raw.length <= max);
    let b;
    try {
      b = JSON.parse(raw);
    } catch {
      check(false, "Invalid JSON.");
    }
    check(b && typeof b === "object" && !Array.isArray(b));
    let verifiedEmail;
    if (a === "relay") {
      const packet = await relay(req, raw, env, db, now);
      gateway = true;
      a = packet.a;
      b = packet.b;
      req = packet.req;
      verifiedEmail = packet.verifiedEmail;
      check(a === "admin-photo" || raw.length <= 66000);
    }
    const cfg = await settings(db);
    const ctx = {
      req,
      url,
      a,
      b,
      db,
      env,
      now,
      cfg,
      clock: period(cfg, now),
      gateway,
      verifiedEmail,
      ...(await authenticate(req, env, db, now)),
    };
    const data = await processAction(ctx);
    if (gateway)
      return Response.json({ result: data, cookie: ctx.cookie }, { headers });
    if (ctx.cookie) headers.set("Set-Cookie", "r24=" + ctx.cookie);
    return Response.json(data, { headers });
  } catch (err) {
    let reference = "";
    if (!err.status || err.status >= 500) {
      reference = crypto.randomUUID();
      const path = url.pathname.slice(5);
      const op =
        /^(admin(-[a-z]+){0,3}|state|register|login|forgot|reset-password|verify|increment|reset|recover|resend|join|leave|contact)$/.test(
          path,
        )
          ? path
          : "request";
      const kind = /sqlite|D1_ERROR|database/i.test(err.message)
        ? "Database operation failed"
        : err.status === 502
          ? "External service unavailable"
          : "Unexpected server error";
      await record(db, now, "server", op, err.status || 500, kind, reference);
      console.error(reference, op, kind);
    }
    return Response.json(
      {
        error:
          (err.status
            ? err.message
            : "Unable to process this request. Please try again.") +
          (reference ? " Reference " + reference.slice(0, 8) : ""),
      },
      { headers, status: err.status || 500 },
    );
  }
}
