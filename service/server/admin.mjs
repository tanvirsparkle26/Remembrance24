import { str, check } from "./auth.mjs";
import { mailStatus, manageMail } from "./mail.mjs";
import { schedule } from "./data.mjs";
export async function admin(ctx) {
  const { a, b, db, cfg, clock, now, user } = ctx;
  check(user?.admin, "Administrator access required.", 403);
  const clean = (v, n) => str(v || "", n, true);
  const integer = (v, max) => {
    check(Number.isSafeInteger(+v) && +v > 0 && +v <= max);
    return +v;
  };
  const category = b.category;
  const log = (id, detail = "") => [
    "INSERT INTO audit VALUES (?,?,?,?,?)",
    user.id,
    a,
    id,
    detail,
    now,
  ];
  if (a.startsWith("admin-email-")) return manageMail(ctx, log);
  if (a === "admin-message") {
    const id = str(b.id);
    await db.batch(
      ["UPDATE messages SET archived=? WHERE id=?", +!!b.archive, id],
      log(id, b.archive ? "Archived" : "Reopened"),
    );
    return { ok: true };
  }
  if (a === "admin-check") {
    const start = Date.now();
    const result = await db.first(
      "SELECT count(*) communities, sum(active) enabled FROM communities",
    );
    const dbMs = Date.now() - start;
    const counts = await db.first(
      "SELECT (SELECT count(*) FROM sessions WHERE expires>?) sessions,(SELECT count(*) FROM links WHERE expires>?) pending,(SELECT max(at) FROM events) lastEvent,(SELECT count(*) FROM diagnostics WHERE status>=400 AND at>=?) errors",
      now,
      now,
      now - 86400000,
    );
    const groups = await db.all(
      `SELECT c.id, coalesce((SELECT sum(count) FROM totals WHERE day=? AND cid=c.id),0) total, coalesce((SELECT sum(amount) FROM events WHERE day=? AND cid=c.id AND uid IS NOT NULL),0) ledger FROM communities c`,
      clock.day,
      clock.day,
    );
    return {
      checked: now,
      dbMs,
      counts,
      groups,
      ...result,
      clock,
      zone: cfg.zone,
      mail: (await mailStatus(ctx)).enabled,
    };
  }
  if (a === "admin") {
    const q = "%" + clean(b.q, 100) + "%";
    const stats = await db.first(
      `SELECT count(*) users, sum(created>=?) registrations,sum(verified) verified, sum(suspended) suspended,
 (SELECT count(*) FROM messages WHERE archived=0) unread,
 (SELECT count(*) FROM diagnostics WHERE status>=400 AND at>=?) errors,
 (SELECT count(DISTINCT uid) FROM totals WHERE day=? AND count>0) participants FROM users`,
      clock.start,
      now - 86400000,
      clock.day,
    );
    const status = {
      verified: "AND verified=1 AND suspended=0",
      pending: "AND verified=0 AND suspended=0",
      suspended: "AND suspended=1",
    };
    const predicate = Object.hasOwn(status, b.filter) ? status[b.filter] : "";
    const users = await db.all(
      `SELECT id,email,name,created,verified,suspended,
 (SELECT group_concat(cid) FROM memberships WHERE uid=u.id AND active=1) joined,
 (SELECT sum(count) FROM totals WHERE uid=u.id) lifetime,
 (SELECT sum(count) FROM totals WHERE uid=u.id AND day=?) today
 FROM users u WHERE (name LIKE ? OR email LIKE ? OR id LIKE ?) ${predicate} ORDER BY created DESC LIMIT 51 OFFSET ?`,
      clock.day,
      q,
      q,
      q,
      Math.max(0, Math.floor(+b.page || 0)) * 50,
    );
    const content = await db.all(
      "SELECT * FROM content WHERE deleted=0 ORDER BY rowid",
    );
    const audit = await db.all(
      "SELECT * FROM audit ORDER BY at DESC LIMIT 100",
    );
    const resets = await db.all(
      "SELECT * FROM events WHERE action='reset' ORDER BY at DESC LIMIT 100",
    );
    const recent = await db.all(
      "SELECT uid,cid,action,amount,at FROM events ORDER BY rowid DESC LIMIT 100",
    );
    const messages = await db.all(
      "SELECT messages.id,email,body,at,archived FROM messages JOIN users ON users.id=uid WHERE archived=? ORDER BY at DESC LIMIT 100",
      +!!b.archive,
    );
    const daily = await db.all(
      "SELECT day, sum(count) total,count(distinct uid) participants FROM totals WHERE day BETWEEN ? AND ? AND count>0 GROUP BY day ORDER BY day",
      clock.day - 6,
      clock.day,
    );
    const diagnostics = await db.all(
      "SELECT * FROM diagnostics ORDER BY at DESC LIMIT 100",
    );
    return {
      stats,
      users,
      content,
      audit,
      resets,
      recent,
      messages,
      cfg,
      daily,
      diagnostics,
      mail: await mailStatus(ctx),
      at: now,
    };
  }
  if (a === "admin-content") {
    check(["darood", "zikr"].includes(category));
    const id = b.id ? str(b.id) : crypto.randomUUID();
    const old = await db.first("SELECT * FROM content WHERE id=?", id);
    check(!old || old.category === category);
    const active = +!!b.active;
    const fields = [
      str(b.arabic, 5000),
      clean(b.latin, 5000),
      clean(b.english, 5000),
      clean(b.bangla, 5000),
    ];
    await db.batch(
      [
        "INSERT INTO content VALUES (?,?,?,?,?,?,?,?,1) ON CONFLICT(id) DO UPDATE SET arabic=excluded.arabic,latin=excluded.latin,english=excluded.english,bangla=excluded.bangla,active=excluded.active,deleted=excluded.deleted,version=content.version+1",
        id,
        category,
        ...fields,
        active,
        +!!b.deleted,
      ],
      ...(!b.deleted && active && b.preferred
        ? [
            [
              "UPDATE communities SET preferred=? WHERE category=?",
              id,
              category,
            ],
          ]
        : []),
      log(
        id,
        JSON.stringify({
          previous: old,
          deleted: b.deleted,
          preferred: b.preferred,
        }),
      ),
    );
  } else if (a === "admin-group") {
    const id = str(b.id);
    const old = await db.first("SELECT * FROM communities WHERE id=?", id);
    check(old);
    if (b.preferred)
      check(
        await db.first(
          "SELECT id FROM content WHERE id=? AND category=? AND active=1 AND deleted=0",
          str(b.preferred),
          old.category,
        ),
      );
    await db.batch(
      [
        "UPDATE communities SET name=?,target=?,description=?,active=?,preferred=? WHERE id=?",
        str(b.name, 60),
        integer(b.target, 1000000000),
        clean(b.description, 400),
        +!!b.active,
        b.preferred || null,
        id,
      ],
      log(id, JSON.stringify(old)),
    );
  } else if (a === "admin-user") {
    const id = str(b.id);
    check(id !== user.id, "You cannot suspend or remove yourself.");
    check(["suspend", "activate", "delete", "revoke"].includes(b.mode));
    await db.batch(
      b.mode === "revoke"
        ? ["DELETE FROM links WHERE uid=?", id]
        : b.mode === "delete"
          ? ["DELETE FROM users WHERE id=?", id]
          : [
              "UPDATE users SET suspended=? WHERE id=?",
              +(b.mode === "suspend"),
              id,
            ],
      ["DELETE FROM sessions WHERE uid=?", id],
      ["DELETE FROM links WHERE uid=?", id],
      log(id, b.mode),
    );
  } else if (a === "admin-settings") {
    const zone = str(b.zone),
      reset = str(b.reset);
    check(/^([01]\d|2[0-3]):[0-5]\d$/.test(reset));
    let anchor = cfg.anchor,
      base = cfg.base;
    if (zone !== cfg.zone || reset !== cfg.reset) {
      try {
        anchor = schedule(zone, reset, now);
      } catch {
        check(false, "Choose a valid IANA time zone.");
      }
      base = clock.day;
    }
    await db.batch(
      [
        "UPDATE config SET zone=?, reset=?, window=?, anchor=?, base=?, countdown=? WHERE id=1",
        zone,
        reset,
        integer(b.window, 365),
        anchor,
        base,
        +!!b.countdown,
      ],
      log("schedule", JSON.stringify(cfg)),
    );
  } else if (a === "admin-photo") {
    check(["darood", "zikr"].includes(category));
    check(
      /^data:image\/(jpeg|png|webp);base64,/.test(b.data),
      "Choose a JPEG, PNG or WebP file.",
    );
    const raw = Uint8Array.from(atob(b.data.split(",")[1]), (v) =>
      v.charCodeAt(0),
    );
    check(raw.length <= 1500000, "Photo must be smaller than 1.5 MB.");
    await db.batch(
      [
        "INSERT OR REPLACE INTO photos VALUES (?,?,?)",
        category,
        b.data.split(";")[0].slice(5),
        raw.buffer,
      ],
      log(category),
    );
  } else check(false);
  return { ok: true };
}
