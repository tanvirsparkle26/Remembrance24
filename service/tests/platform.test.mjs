import test from "node:test";
import assert from "node:assert/strict";
import api from "../server/api.mjs";
import { sqlite } from "../server/sqlite.mjs";
import { DAY } from "../server/data.mjs";
function setup() {
  const links = {},
    DB = sqlite();
  const env = {
    DB,
    ADMIN_EMAIL: "staff@example.org",
    mail: async (email, link) => (links[email] = link.split("#")[1]),
  };
  let now = Date.parse("2026-01-01T17:59:55Z");
  const time = (delta) => (now += delta);
  function client() {
    let cookie = "";
    return async (a, b = {}, expected = 200) => {
      const response = await api(
        new Request("https://r.test/api/" + a, {
          method: "POST",
          headers: { cookie, "Content-Type": "application/json", "x-r24": "1" },
          body: JSON.stringify(b),
        }),
        env,
        now,
      );
      const r = await response.json();
      assert.equal(
        response.status,
        expected,
        a + " " + JSON.stringify(r).slice(0, 300),
      );
      if (response.headers.has("set-cookie"))
        cookie = response.headers.get("set-cookie").split(";")[0];
      return r;
    };
  }
  const password = crypto.randomUUID();
  async function register(name) {
    const c = client(),
      email = name + "@example.org";
    await c("register", { email, name, password });
    await c("login", { email, password }, 403);
    await c("verify", { code: links[email], password });
    return c;
  }
  return { DB, env, links, time, client, password, register };
}
test("Email verification, reset, logout and session revocation", async () => {
  const { register, links, client, password } = setup();
  const c = await register("alice"),
    d = client(),
    email = "alice@example.org";
  assert.equal((await c("state")).user.email, email);
  await c("logout");
  assert.equal((await c("state")).user, null);
  await d("login", { email, password });
  await c("forgot", { email });
  await c("reset-password", {
    code: links[email],
    password: crypto.randomUUID(),
  });
  await c("reset-password", { code: links[email], password }, 400);
  assert.equal((await d("state")).user, null);
  await d("login", { email, password }, 401);
});
test("4 memberships, concurrent taps, retry, persistence, independent counts, global rank, reset, history, rollover and consistency", async () => {
  const { register, client, password, time, DB } = setup();
  const a = await register("alice"),
    b = await register("bob"),
    pub = client();
  const state = await a("state");
  const uid = state.user.id;
  const ids = state.groups.map((g) => g.id);
  assert.equal(ids.length, 4);
  for (const cid of ids) await a("join", { cid });
  const day = state.clock.day;
  const op = (i = 0) => ({ uid, day, cid: ids[i], op: crypto.randomUUID() });
  const retry = op();
  await Promise.all([
    a("increment", retry),
    a("increment", retry),
    ...Array.from({ length: 29 }, () => a("increment", op())),
  ]);
  await a("logout");
  await a("login", { email: "alice@example.org", password, remember: true });
  assert.equal((await a("state")).groups[0].mine, 30);
  assert.equal((await a("increment", op())).mine, 31);
  for (let i = 0; i < 19; i++) await a("increment", op());
  for (let i = 0; i < 20; i++) await a("increment", op(2));
  await a("increment", op(1));
  await a("increment", op(3));
  assert.deepEqual(
    (await a("state")).groups.map((g) => g.mine),
    [50, 1, 20, 1],
  );
  await b("join", { cid: ids[0] });
  const bob = (await b("state")).user.id;
  await b("increment", { ...op(), uid: bob });
  const s = await pub("state", { board: "all" });
  assert.deepEqual(
    s.board.map((r) => r.score),
    [72, 1],
  );
  assert.equal(s.groups[0].total, 51);
  assert.equal(JSON.stringify(s).includes("@example.org"), false);
  const reset = op();
  await a("reset", reset);
  await a("reset", reset);
  assert.deepEqual(
    (await b("state", { board: "all" })).board.map((r) => r.score),
    [22, 1],
  );
  assert.deepEqual(
    (await a("state")).groups.map((g) => g.mine),
    [0, 1, 20, 1],
  );
  assert.equal(
    DB.db.prepare("select amount from events where action='reset'").get()
      .amount,
    -50,
  );
  time(5000);
  const next = await a("state", { private: true, board: "all" });
  assert.equal(next.clock.end - next.clock.now, DAY);
  assert.equal(next.clock.label, "2026-01-02");
  assert.deepEqual(
    next.groups.map((g) => g.total),
    [0, 0, 0, 0],
  );
  assert.deepEqual(next.board, []);
  assert.equal(next.personal.history[0].total, 22);
  await a("increment", op(2), 409);
  await a("increment", { ...op(2), day: day + 1 });
  assert.equal((await a("state", { private: true })).personal.streak, 2);
  time(DAY);
  await a("increment", { ...op(2), day: day + 2 });
  await b("increment", { ...op(), uid: bob, day: day + 2 });
  const ratings = (await pub("state", { board: "all" })).board
    .map((r) => r.rating)
    .sort();
  assert.deepEqual(ratings, [3.3, 5]);
});
test("Admin access, mutable readings, settings, suspension and row ownership", async () => {
  const { register, client } = setup();
  const a = await register("staff"),
    u = await register("member"),
    anon = client();
  const s = await u("state"),
    uid = s.user.id,
    cid = s.groups[0].id;
  await anon("join", { cid }, 401);
  await u("admin", {}, 403);
  await u("admin-settings", {}, 403);
  await u("join", { cid });
  await u(
    "increment",
    { uid: "another", cid, op: crypto.randomUUID(), day: s.clock.day },
    403,
  );
  await u("increment", {
    uid,
    cid,
    op: crypto.randomUUID(),
    day: s.clock.day,
    amount: 700,
  });
  assert.equal((await u("state")).groups[0].mine, 1);
  const r = (await a("admin")).content[0];
  await a("admin-content", { ...r, arabic: "اللهم صل وسلم على نبينا محمد" });
  assert.equal(
    (await u("state")).groups[0].arabic,
    "اللهم صل وسلم على نبينا محمد",
  );
  await a("admin-settings", {
    zone: "Asia/Dhaka",
    reset: "06:30",
    window: 15,
    countdown: true,
  });
  const changed = await u("state");
  assert.equal(changed.groups[0].mine, 1);
  assert.equal(changed.clock.end, Date.parse("2026-01-02T00:30:00Z"));
  await a("admin-user", { mode: "suspend", id: uid });
  assert.equal((await u("state")).user, null);
});
test("Email and password work without an external identity or mail provider", async () => {
  const { env, client, DB, password } = setup();
  delete env.mail;
  const c = client(),
    d = client(),
    email = "new@example.org";
  await c(
    "register",
    { name: "Reserved", email: env.ADMIN_EMAIL, password },
    403,
  );
  const { recovery } = await c("register", {
    name: "New member",
    email: email.toUpperCase(),
    password,
  });
  assert.ok(recovery.length >= 32);
  const member = (await c("state")).user;
  assert.equal(member.email, email);
  assert.equal(member.verified, 0);
  assert.equal(member.admin, false);
  assert.equal(member.hasRecovery, 1);
  assert.equal(member.recovery_hash, undefined);
  const row = DB.db
    .prepare("SELECT password,recovery_hash FROM users WHERE email=?")
    .get(email);
  assert.notEqual(row.password, password);
  assert.notEqual(row.recovery_hash, recovery);
  await d("register", { email, password, name: "Duplicate" }, 409);
  await c("join", { cid: "darood-50k" });
  await c("logout");
  await c("login", { email, password: crypto.randomUUID() }, 401);
  await c("login", { email, password });
  assert.equal((await c("state")).groups[0].joined, 1);
  await c("hosted-login", {}, 400);
  env.ADMIN_EMAIL = email;
  await c("admin", {}, 403);
  const replacement = crypto.randomUUID();
  await d(
    "recover",
    { email, password: replacement, recovery: crypto.randomUUID() },
    403,
  );
  const reset = await d("recover", { email, password: replacement, recovery });
  assert.notEqual(reset.recovery, recovery);
  assert.equal((await c("state")).user, null);
  await c("recover", { email, password, recovery }, 403);
  await c("login", { email, password }, 401);
  await c("login", { email, password: replacement });
  await c("admin", {}, 403);
  await c("delete", { password: replacement });
  assert.equal((await d("state")).user, null);
});
test("Existing verified members retain access, can set recovery codes and change passwords", async () => {
  const { env, client, register, password } = setup();
  const owner = await register("staff");
  delete env.mail;
  const c = client();
  const email = env.ADMIN_EMAIL;
  await c("login", { email, password });
  assert.equal((await c("state")).user.admin, true);
  await c("new-recovery", { current: crypto.randomUUID() }, 403);
  const { recovery } = await c("new-recovery", { current: password });
  const rotated = await c("new-recovery", { current: password });
  assert.notEqual(rotated.recovery, recovery);
  await c("recover", { email, password, recovery }, 403);
  const next = crypto.randomUUID();
  await c("change-password", { current: password, password: next });
  assert.equal((await owner("state")).user, null);
  assert.equal((await c("state")).user.admin, true);
  await owner("login", { email, password: next });
  await owner("admin");
});
test("Signed Hatchable code verification, login and reset preserve the account and invalidate sessions", async () => {
  const { env, client, password } = setup();
  delete env.mail;
  env.RELAY_KEY = crypto.randomUUID();
  const email = "reader@example.org",
    d = client();
  const payload = { name: "Reader", email, password };
  await d("email-register", payload, 403);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env.RELAY_KEY),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  let session = "";
  async function relay(
    action,
    payload,
    verified = "",
    status = 200,
    id = crypto.randomUUID(),
  ) {
    const time = Date.now();
    const body = JSON.stringify({
      action,
      payload,
      email: verified,
      time,
      id,
      session,
    });
    const proof = Buffer.from(
      await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)),
    ).toString("hex");
    const m = await api(
      new Request("https://r.test/api/relay", {
        method: "POST",
        headers: {
          "x-relay-proof": proof,
          "x-r24": "1",
          "Content-Type": "application/json",
        },
        body,
      }),
      env,
      time,
    );
    assert.equal(m.status, status, action);
    const out = await m.json();
    if (out.cookie) session = out.cookie.split(";")[0];
    return out.result;
  }
  await relay("email-register", payload, "", 403);
  const nonce = crypto.randomUUID();
  await relay("email-register", payload, email, 200, nonce);
  const s = await relay("state", {});
  assert.equal(s.user.verified, 1);
  assert.equal(s.user.admin, false);
  assert.equal(s.auth.codes, true);
  await relay("email-register", payload, email, 409, nonce);
  await relay("admin", {}, "", 403);
  await d("login", { email, password });
  const replacement = crypto.randomUUID();
  await relay(
    "email-reset",
    { email, password: replacement },
    "other@example.org",
    403,
  );
  await relay("email-reset", { email, password: replacement }, email);
  assert.equal((await d("state")).user, null);
  await d("login", { email, password }, 401);
  await d("login", { email, password: replacement });
  assert.equal((await d("state")).user.id, s.user.id);
});
test("Admin diagnostics, inbox controls, sender encryption and confirmation", async () => {
  const { register, client, env, DB, password } = setup();
  const admin = await register("staff");
  const member = await register("other");
  const anon = client();
  await anon("admin-check", {}, 403);
  await member("admin-email-test", {}, 403);
  await member("contact", { body: "Test question" });
  const initial = await admin("admin");
  assert.equal(initial.stats.unread, 1);
  await admin("admin-message", { id: initial.messages[0].id, archive: true });
  assert.equal((await admin("admin")).stats.unread, 0);
  assert.equal((await admin("admin-check")).groups.length, 4);
  delete env.mail;
  env.APP_URL = "https://r.test";
  env.MAIL_CONFIG_KEY = Buffer.from(
    crypto.getRandomValues(new Uint8Array(32)),
  ).toString("base64");
  const apiKey = crypto.randomUUID();
  const outbox = [];
  env.mailTransport = async (url, opts) => {
    assert.equal(url, "https://api.brevo.com/v3/smtp/email");
    assert.equal(opts.headers["api-key"], apiKey);
    outbox.push(JSON.parse(opts.body));
    return new Response("{}", { status: 201 });
  };
  await admin("admin-email-connect", {
    current: password,
    provider: "Brevo",
    sender: "hello@example.org",
    apiKey,
  });
  assert.equal(outbox[0].to[0].email, env.ADMIN_EMAIL);
  const code = outbox[0].textContent.split("\n\n")[2];
  assert.equal((await anon("state")).auth.mail, false);
  await admin("admin-email-confirm", { code: "INVALID" }, 400);
  await admin("admin-email-confirm", { code });
  assert.equal((await anon("state")).auth.mail, true);
  const data = await admin("admin");
  assert.ok(!JSON.stringify(data).includes(apiKey));
  assert.ok(!JSON.stringify(data).includes(code));
  assert.ok(
    !DB.db
      .prepare("SELECT sealed FROM mail_config")
      .get()
      .sealed.includes(apiKey),
  );
  await member("forgot", { email: "other@example.org" });
  assert.equal(outbox[1].to[0].email, "other@example.org");
  assert.ok(outbox[1].textContent.includes("https://r.test/reset-password#"));
  await admin("admin-email-disable", { current: password });
  assert.equal((await anon("state")).auth.mail, false);
});
