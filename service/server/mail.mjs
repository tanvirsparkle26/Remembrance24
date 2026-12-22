import { check, str, digest, secret, matches, limit } from "./security.mjs";

const bytes = new TextEncoder();
const base64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unbase64 = (src) => Uint8Array.from(atob(src), (c) => c.charCodeAt(0));
async function key(env) {
  check(env.MAIL_CONFIG_KEY, "The hosting encryption key is missing.", 503);
  return crypto.subtle.importKey(
    "raw",
    unbase64(env.MAIL_CONFIG_KEY),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
}
function options(iv, provider, sender) {
  return {
    name: "AES-GCM",
    iv,
    additionalData: bytes.encode(JSON.stringify([provider, sender])),
  };
}
async function seal(env, provider, sender, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    options(iv, provider, sender),
    await key(env),
    bytes.encode(value),
  );
  return base64(iv) + "." + base64(encrypted);
}
async function open(env, { provider, sender, sealed }) {
  const [iv, cipher] = sealed.split(".").map(unbase64);
  const data = await crypto.subtle.decrypt(
    options(iv, provider, sender),
    await key(env),
    cipher,
  );
  return new TextDecoder().decode(data);
}
export function mailConfigured(env, cfg) {
  return !!(
    env.mail ||
    (env.APP_URL &&
      ((env.MAIL_FROM && (env.RESEND_API_KEY || env.BREVO_API_KEY)) ||
        cfg?.mail_active))
  );
}
export async function record(
  db,
  at,
  category,
  operation,
  status,
  detail,
  id = crypto.randomUUID(),
) {
  try {
    await db.batch(
      [
        "INSERT INTO diagnostics VALUES(?,?,?,?,?,?)",
        id,
        at,
        category,
        operation,
        status,
        detail,
      ],
      [
        "DELETE FROM diagnostics WHERE id IN (SELECT id FROM diagnostics ORDER BY at DESC LIMIT -1 OFFSET 500)",
      ],
    );
  } catch {
    console.error("Diagnostic event unavailable", id);
  }
}
function native(env) {
  if (
    !env.MAIL_FROM ||
    !env.APP_URL ||
    !(env.BREVO_API_KEY || env.RESEND_API_KEY)
  )
    return null;
  return {
    provider: env.BREVO_API_KEY ? "Brevo" : "Resend",
    sender: env.MAIL_FROM,
    apiKey: env.BREVO_API_KEY || env.RESEND_API_KEY,
  };
}
async function active(ctx) {
  const row = await ctx.db.first(
    "SELECT provider,sender,sealed FROM mail_config WHERE slot='active'",
  );
  if (!row) return native(ctx.env);
  return { ...row, apiKey: await open(ctx.env, row) };
}
function message(type, link, code) {
  const reset = type === "reset-password",
    test = type === "setup" || type === "test";
  const action = reset ? "Reset your password" : "Verify your email";
  const title = test
    ? "Remembrance24 email test"
    : action + " for Remembrance24";
  const intro = test
    ? code
      ? "Enter this code in the admin panel within 10 minutes to enable account emails."
      : "Your Remembrance24 email settings are working."
    : reset
      ? "Use this link to choose a new password. It expires in 30 minutes and works once."
      : "Confirm your email address to activate your account. Enter your registration password after opening the link. It expires in 30 minutes.";
  const foot =
    "If you didn’t request this email, you can ignore it. Never share your password or recovery code.";
  const body = code
    ? '<strong style="letter-spacing:4px;font-size:26px">' + code + "</strong>"
    : test
      ? ""
      : '<a style="background:#087a4b;color:white;display:inline-block;padding:13px 22px;border-radius:10px;text-decoration:none" href="' +
        link +
        '">' +
        action +
        "</a>";
  return {
    subject: title,
    text: [title, intro, code || link, foot].filter(Boolean).join("\n\n"),
    html:
      '<div style="background:#f2f7f4;padding:30px 12px;font:16px/1.6 Arial;color:#163b2c"><div style="max-width:500px;background:white;margin:auto;padding:32px;border-radius:18px"><div style="font:700 25px Georgia;color:#064e3b">Remembrance<span style="color:#ac802b">24</span></div><h2>' +
      title +
      "</h2><p>" +
      intro +
      "</p>" +
      body +
      '<p style="font-size:14px;margin-top:28px;color:#53685c">' +
      foot +
      "</p></div></div>",
  };
}
async function deliver(ctx, cfg, to, type, link, code) {
  const { db, env, now } = ctx;
  const msg = message(type, link, code);
  const brevo = cfg.provider === "Brevo";
  const sender = cfg.sender.match(/<([^>]+)>/)?.[1] || cfg.sender;
  const req = brevo
    ? {
        url: "https://api.brevo.com/v3/smtp/email",
        headers: { "api-key": cfg.apiKey },
        body: {
          sender: { email: sender, name: "Remembrance24" },
          to: [{ email: to }],
          subject: msg.subject,
          htmlContent: msg.html,
          textContent: msg.text,
        },
      }
    : {
        url: "https://api.resend.com/emails",
        headers: { Authorization: "Bearer " + cfg.apiKey },
        body: { from: "Remembrance24 <" + sender + ">", to: [to], ...msg },
      };
  let status = 0;
  try {
    const response = await (env.mailTransport || fetch)(req.url, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(8500),
      headers: { "Content-Type": "application/json", ...req.headers },
      body: JSON.stringify(req.body),
    });
    status = response.status;
  } catch {}
  const success = status >= 200 && status < 300;
  const detail = success
    ? "Accepted by provider"
    : status === 401
      ? "Check the API key"
      : status === 429
        ? "Provider rate limit reached"
        : status === 403 || status === 422 || status === 400
          ? "Check sender verification, account limits and recipient permissions"
          : status
            ? "Provider unavailable"
            : "Unable to reach provider";
  await record(
    db,
    now,
    "email",
    type,
    status || 502,
    cfg.provider + " · " + detail,
  );
  check(success, detail + ".", 502);
}
export async function sendAccountEmail(ctx, email, purpose, code) {
  const link =
    new URL(ctx.env.APP_URL || ctx.url.origin).origin +
    "/" +
    purpose +
    "#" +
    code;
  if (ctx.env.mail) return ctx.env.mail(email, link);
  const cfg = await active(ctx);
  check(cfg, "No email sender is active.", 503);
  return deliver(ctx, cfg, email, purpose, link);
}
export async function mailStatus(ctx) {
  const rows = await ctx.db.all(
    "SELECT slot,provider,sender,updated,expires FROM mail_config",
  );
  const fallback = native(ctx.env);
  return {
    enabled: mailConfigured(ctx.env, ctx.cfg),
    canConfigure: !!(ctx.env.MAIL_CONFIG_KEY && ctx.env.APP_URL),
    active:
      rows.find((r) => r.slot === "active") ||
      (fallback
        ? {
            provider: fallback.provider,
            sender: fallback.sender,
            runtime: true,
          }
        : null),
    pending:
      rows.find((r) => r.slot === "pending" && r.expires > ctx.now) || null,
    origin: ctx.env.APP_URL ? new URL(ctx.env.APP_URL).origin : ctx.url.origin,
  };
}
export async function manageMail(ctx, log) {
  const { a, b, db, now, user, env } = ctx;
  await limit(db, "mail-admin:" + user.id, 6, now);
  if (a === "admin-email-test") {
    const cfg = await active(ctx);
    check(cfg, "Connect a sender first.");
    await deliver(ctx, cfg, user.email, "test");
    return { ok: true };
  }
  if (a === "admin-email-confirm") {
    const pending = await db.first(
      "SELECT proof,expires FROM mail_config WHERE slot='pending'",
    );
    const proof = await digest(user.id + ":" + str(b.code, 16));
    check(
      pending && pending.expires > now && pending.proof === proof,
      "The code is incorrect or expired. Check the latest test email.",
    );
    const results = await db.batch(
      [
        "INSERT OR REPLACE INTO mail_config SELECT 'active',provider,sender,sealed,NULL,NULL,? FROM mail_config WHERE slot='pending' AND proof=? AND expires>? RETURNING provider",
        now,
        proof,
        now,
      ],
      ["DELETE FROM mail_config WHERE slot='pending' AND proof=?", proof],
      log("Account emails enabled"),
    );
    check(results[0].results.length, "Test expired. Send a new test.");
    return { ok: true };
  }
  check(["admin-email-connect", "admin-email-disable"].includes(a));
  const owner = await db.first(
    "SELECT password FROM users WHERE id=?",
    user.id,
  );
  check(
    await matches(b.current, owner.password),
    "Incorrect administrator password.",
    403,
  );
  if (a === "admin-email-disable") {
    await db.batch(["DELETE FROM mail_config"], log("Removed saved sender"));
    return { ok: true };
  }
  check(
    env.APP_URL && env.MAIL_CONFIG_KEY,
    "Set APP_URL and MAIL_CONFIG_KEY in the host first.",
  );
  const provider = b.provider,
    sender = str(b.sender, 254),
    apiKey = str(b.apiKey, 512);
  check(
    ["Brevo", "Resend"].includes(provider) &&
      /^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(sender) &&
      !/[\r\n]/.test(apiKey),
    "Check your sender address and provider.",
  );
  const sealed = await seal(env, provider, sender, apiKey);
  const code = secret().slice(0, 10).toUpperCase();
  await deliver(
    ctx,
    { provider, sender, apiKey },
    user.email,
    "setup",
    null,
    code,
  );
  await db.batch(
    [
      "INSERT OR REPLACE INTO mail_config VALUES('pending',?,?,?,?,?,?)",
      provider,
      sender,
      sealed,
      await digest(user.id + ":" + code),
      now + 600000,
      now,
    ],
    log("Tested " + provider),
  );
  return { ok: true };
}
