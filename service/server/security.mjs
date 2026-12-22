export function check(ok, message = "Invalid request.", status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
export function str(s, max = 100, optional = false) {
  check(
    typeof s === "string" && s.length <= max && (optional || s.trim()),
    "Please check the required fields and their length.",
  );
  return s.trim();
}
const enc = new TextEncoder();
const hex = (buf) =>
  Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
export const secret = () => hex(crypto.getRandomValues(new Uint8Array(32)));
export const digest = async (s) =>
  hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
export async function hash(pass, salt = secret()) {
  check(
    typeof pass === "string" && pass.length >= 10 && pass.length <= 256,
    "Use 10–256 characters for your password.",
  );
  // Each native Workers PBKDF2 call has an iteration limit.
  let key = enc.encode(pass);
  for (let i = 0; i < 6; i++) {
    const k = await crypto.subtle.importKey("raw", key, "PBKDF2", false, [
      "deriveBits",
    ]);
    key = await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: enc.encode(salt + ":" + i),
        iterations: 100000,
        hash: "SHA-256",
      },
      k,
      256,
    );
  }
  return salt + "." + hex(key);
}
export async function matches(pass, stored) {
  const candidate = await hash(pass, stored.split(".")[0]);
  let diff = candidate.length ^ stored.length;
  for (let i = 0; i < candidate.length; i++)
    diff |= candidate.charCodeAt(i) ^ stored.charCodeAt(i);
  return diff === 0;
}
export async function limit(db, id, n, now) {
  const k = await digest(id + ":" + Math.floor(now / 60000));
  const row = await db.first(
    "INSERT INTO throttle VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET n=n+1 RETURNING n",
    k,
    now + 120000,
  );
  check(row.n <= n, "Please wait a minute and try again.", 429);
  if (Math.random() < 0.01)
    await db.batch(
      ...["throttle", "sessions", "links"].map((t) => [
        "DELETE FROM " + t + " WHERE expires<?",
        now,
      ]),
    );
}
