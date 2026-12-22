import { DAY } from "./data.mjs";
import {
  check,
  str,
  secret,
  digest,
  hash,
  matches,
  limit,
} from "./security.mjs";
import { mailConfigured, sendAccountEmail } from "./mail.mjs";
export { check, str, limit } from "./security.mjs";
export async function authenticate(req, env, db, now) {
  const token = await digest(
    req.headers.get("Cookie")?.match(/(?:^|; *)r24=([0-9a-f]{64})/)?.[1] || "",
  );
  const user = await db.first(
    "SELECT u.id,u.name,u.email,u.display,u.anon,u.created,u.verified,(u.recovery_hash IS NOT NULL) hasRecovery FROM sessions s JOIN users u ON u.id=s.uid WHERE token=? AND expires>? AND suspended=0 AND (u.verified=1 OR u.direct_login=1)",
    token,
    now,
  );
  if (user)
    user.admin =
      !!user.verified &&
      !!env.ADMIN_EMAIL &&
      user.email === env.ADMIN_EMAIL.trim().toLowerCase();
  return { token, user };
}
function newRecoveryCode() {
  return secret().slice(0, 32).toUpperCase().match(/.{4}/g).join("-");
}
function recoveryHash(code) {
  return digest(
    "r24-recovery-v1:" + str(code, 80).replace(/[-\s]/g, "").toUpperCase(),
  );
}
export async function account(ctx) {
  const { a, b, db, env, now, req, url, token, user } = ctx;
  const session = async (id, remember = true) => {
    const raw = secret(),
      age = remember ? 30 : 1;
    await db.run(
      "INSERT INTO sessions VALUES (?,?,?)",
      await digest(raw),
      id,
      now + age * DAY,
    );
    ctx.cookie =
      raw +
      "; Path=/; HttpOnly; SameSite=Lax" +
      (remember ? "; Max-Age=2592000" : "") +
      (url.protocol === "https:" ? "; Secure" : "");
    return { ok: true };
  };
  const mail = mailConfigured(env, ctx.cfg);
  if (a === "logout") {
    await db.run("DELETE FROM sessions WHERE token=?", token);
    ctx.cookie = "; Path=/; Max-Age=0; HttpOnly; SameSite=Lax";
    return { ok: true };
  }
  if (a === "delete") {
    check(user, "Please sign in.", 401);
    const info = await db.first(
      "SELECT password FROM users WHERE id=?",
      user.id,
    );
    check(await matches(b.password, info.password), "Incorrect password.", 403);
    await db.batch(
      ["DELETE FROM users WHERE id=?", user.id],
      ["INSERT INTO audit VALUES (?,?,?,?,?)", user.id, a, user.id, "", now],
    );
    ctx.cookie = "; Path=/; Max-Age=0; HttpOnly; SameSite=Lax";
    return { ok: true };
  }
  const ip = req.headers.get("cf-connecting-ip") || "local";
  await limit(db, "auth:" + ip, ctx.gateway ? 180 : 30, now);
  if (a === "verify" || a === "reset-password") {
    const code = await digest(str(b.code, 128));
    const password = a === "reset-password" ? await hash(b.password) : null;
    if (a === "verify") {
      const candidate = await db.first(
        "SELECT u.password FROM links l JOIN users u ON l.uid=u.id WHERE l.token=? AND l.purpose=? AND l.expires>?",
        code,
        a,
        now,
      );
      check(candidate, "This link is invalid or expired. Request a new link.");
      check(
        await matches(b.password, candidate.password),
        "Enter the password you chose at registration.",
        403,
      );
    }
    const link = await db.first(
      "DELETE FROM links WHERE token=? AND purpose=? AND expires>? RETURNING uid",
      code,
      a,
      now,
    );
    check(link, "This link is invalid or expired. Request a new link.");
    const u = await db.first(
      "SELECT suspended FROM users WHERE id=?",
      link.uid,
    );
    check(u && !u.suspended, "Account unavailable.", 403);
    await db.batch(
      ["DELETE FROM links WHERE uid=?", link.uid],
      ["DELETE FROM sessions WHERE uid=?", link.uid],
      [
        "UPDATE users SET verified=1,direct_login=0,recovery_hash=CASE WHEN ? IS NULL THEN recovery_hash ELSE NULL END,password=coalesce(?,password) WHERE id=?",
        password,
        password,
        link.uid,
      ],
    );
    return session(link.uid);
  }
  if (a === "change-password" || a === "new-recovery") {
    check(user, "Sign in to continue.", 401);
    await limit(db, "account:" + user.id, 8, now);
    const current = await db.first(
      "SELECT password FROM users WHERE id=?",
      user.id,
    );
    check(
      current && (await matches(b.current, current.password)),
      "Incorrect current password.",
      403,
    );
    if (a === "new-recovery") {
      const recovery = newRecoveryCode();
      const row = await db.first(
        "UPDATE users SET recovery_hash=? WHERE id=? AND password=? AND suspended=0 RETURNING id",
        await recoveryHash(recovery),
        user.id,
        current.password,
      );
      check(row, "Your account changed. Please sign in again.", 409);
      return { recovery };
    }
    const updated = await hash(b.password);
    const results = await db.batch(
      [
        "UPDATE users SET password=? WHERE id=? AND password=? AND suspended=0 RETURNING id",
        updated,
        user.id,
        current.password,
      ],
      [
        "DELETE FROM sessions WHERE uid=? AND EXISTS(SELECT 1 FROM users WHERE id=? AND password=?)",
        user.id,
        user.id,
        updated,
      ],
      [
        "DELETE FROM links WHERE uid=? AND EXISTS(SELECT 1 FROM users WHERE id=? AND password=?)",
        user.id,
        user.id,
        updated,
      ],
    );
    check(
      results[0].results.length,
      "Your account changed. Please sign in again.",
      409,
    );
    return session(user.id);
  }
  const email = str(b.email, 254).toLowerCase();
  check(
    /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email),
    "Enter a valid email address.",
  );
  await limit(db, "email:" + email, 10, now);
  let u = await db.first("SELECT * FROM users WHERE email=?", email);
  if (a.startsWith("email-")) {
    check(
      ctx.gateway && ctx.verifiedEmail === email,
      "Verify your email to continue.",
      403,
    );
    if (a === "email-register") {
      check(
        !u,
        "This address is registered. Log in or use Forgot password.",
        409,
      );
      const id = "R24-" + secret().slice(0, 12).toUpperCase();
      const name = str(b.name, 80);
      const created = await db.first(
        "INSERT INTO users(id,name,display,email,password,verified,created) VALUES (?,?,?,?,?,1,?) ON CONFLICT(email) DO NOTHING RETURNING id",
        id,
        name,
        name,
        email,
        await hash(b.password),
        now,
      );
      check(created, "This email is already registered.", 409);
      return session(id);
    }
    check(
      u && !u.suspended,
      "Account unavailable. Check your email or register.",
      403,
    );
    if (a === "email-verify") {
      check(
        user?.id === u.id || (await matches(b.password, u.password)),
        "Please enter the password for this account.",
        403,
      );
      await db.run(
        "UPDATE users SET verified=1,direct_login=0 WHERE id=?",
        u.id,
      );
    } else {
      const password = await hash(b.password);
      await db.batch(
        [
          "UPDATE users SET verified=1,direct_login=0,password=?,recovery_hash=NULL WHERE id=?",
          password,
          u.id,
        ],
        ["DELETE FROM sessions WHERE uid=?", u.id],
        ["DELETE FROM links WHERE uid=?", u.id],
      );
    }
    return session(u.id);
  }
  check(
    !ctx.gateway || !["register", "forgot", "resend"].includes(a),
    "Please verify your email using the code sent to your inbox.",
    403,
  );
  if (a === "recover") {
    const oldKey = await recoveryHash(b.recovery);
    const error = "Invalid email or recovery code.";
    check(
      u &&
        !u.suspended &&
        u.recovery_hash === oldKey &&
        (u.verified || u.direct_login),
      error,
      403,
    );
    const recovery = newRecoveryCode();
    const key = await recoveryHash(recovery);
    const updated = await hash(b.password);
    const result = await db.batch(
      [
        "UPDATE users SET password=?,recovery_hash=? WHERE id=? AND recovery_hash=? AND suspended=0 RETURNING id",
        updated,
        key,
        u.id,
        oldKey,
      ],
      [
        "DELETE FROM sessions WHERE uid=? AND EXISTS(SELECT 1 FROM users WHERE id=? AND recovery_hash=?)",
        u.id,
        u.id,
        key,
      ],
      [
        "DELETE FROM links WHERE uid=? AND EXISTS(SELECT 1 FROM users WHERE id=? AND recovery_hash=?)",
        u.id,
        u.id,
        key,
      ],
    );
    check(result[0].results.length, error, 403);
    return { ...(await session(u.id)), recovery };
  }
  if (a === "login") {
    const valid = await matches(b.password, u?.password || "0".repeat(129));
    check(
      valid && u && !u.suspended,
      "Email or password is incorrect, or the account is unavailable.",
      401,
    );
    check(
      u.verified || u.direct_login,
      "Please verify your email first. You can request a new verification link below.",
      403,
    );
    return session(u.id, !!b.remember);
  }
  const registering = a === "register";
  const purpose = a === "forgot" ? "reset-password" : "verify";
  if (registering) {
    check(
      !u,
      "This email is already registered. Log in or recover your account.",
      409,
    );
    const reserved =
      !!env.ADMIN_EMAIL && email === env.ADMIN_EMAIL.trim().toLowerCase();
    check(
      !reserved || mail,
      "This address is reserved. Please use your existing account or contact the administrator.",
      403,
    );
    await limit(db, "signup:" + ip, 10, now);
    const id = "R24-" + secret().slice(0, 12).toUpperCase();
    const name = str(b.name, 80);
    const recovery = mail ? null : newRecoveryCode();
    const created = await db.first(
      "INSERT INTO users(id,name,display,email,password,verified,created,direct_login,recovery_hash) VALUES (?,?,?,?,?,0,?,?,?) ON CONFLICT(email) DO NOTHING RETURNING id",
      id,
      name,
      name,
      email,
      await hash(b.password),
      now,
      +!mail,
      recovery ? await recoveryHash(recovery) : null,
    );
    check(
      created,
      "This email is already registered. Log in or recover your account.",
      409,
    );
    if (recovery) return { ...(await session(id)), recovery };
    u = { id };
  }
  check(mail, "Use the recovery code you saved in account settings.", 400);
  if (!u || u.suspended || (purpose === "verify" && u.verified))
    return { mailed: true };
  await limit(db, "send:" + email, 3, now);
  await limit(db, "send-ip:" + ip, 12, now);
  // Only a digest is persisted. A newly issued link invalidates earlier links of the same type.
  const code = secret(),
    tokenHash = await digest(code);
  await db.batch(
    ["DELETE FROM links WHERE uid=? AND purpose=?", u.id, purpose],
    [
      "INSERT INTO links VALUES (?,?,?,?)",
      tokenHash,
      u.id,
      purpose,
      now + 1800000,
    ],
  );
  try {
    await sendAccountEmail(ctx, email, purpose, code);
  } catch (err) {
    await db.run("DELETE FROM links WHERE token=?", tokenHash);
    if (registering)
      check(
        false,
        "Your account is pending. Delivery failed. Try resending the verification link.",
        502,
      );
    // Keep reset responses identical for known and unknown addresses.
  }
  return { mailed: true };
}
