import { EmailCode, onHatchable } from "./verification";
import React, { useState } from "react";
import {
  Field,
  CheckBox,
  values,
  api,
  route,
  fmt,
  Metrics,
  date,
  Rating,
  Cards,
  Modal,
  Timer,
  sum,
  label,
} from "./common";
import { MailCheck, KeyRound, Copy, Check } from "lucide-react";
export const authPages = {
  login: "Log in",
  register: "Create an account",
  forgot: "Recover your account",
  recover: "Use a recovery code",
  resend: "Verify your email",
  verify: "Verify your email",
  "reset-password": "Reset password",
};
function Recovery({ value, done }) {
  const [copied, set] = useState(false);
  return (
    <div className="recovery">
      <KeyRound size={34} />
      <h2>Save your recovery code</h2>
      <p>
        Keep this code in a password manager or another private place. You’ll
        need it to reset a forgotten password. It’s shown only once.
      </p>
      <input
        readOnly
        aria-label="Recovery code"
        onClick={(e) => e.currentTarget.select()}
        value={value}
      />
      <button
        className="plain"
        type="button"
        onClick={async (e) => {
          const input = e.currentTarget
            .previousElementSibling as HTMLInputElement;
          try {
            await navigator.clipboard.writeText(value);
            set(true);
          } catch {
            input.select();
          }
        }}
      >
        {copied ? <Check size={17} /> : <Copy size={17} />}
        {copied ? "Copied" : "Copy code"}
      </button>
      <button type="button" onClick={done}>
        Continue
      </button>
    </div>
  );
}
export function Auth({ ctx, mode }) {
  if (onHatchable && ["register", "forgot", "resend"].includes(mode))
    return <EmailCode ctx={ctx} mode={mode} />;
  return <PasswordForm ctx={ctx} mode={mode} />;
}
function PasswordForm({ ctx, mode }) {
  const { s, run, refresh } = ctx;
  const [busy, wait] = useState(false),
    [mailed, send] = useState(false),
    [key, setKey] = useState("");
  const next = new URLSearchParams(location.search).get("next");
  const community = s.groups.find((g) => g.id === next && g.active);
  const suffix = community ? "?next=" + next : "";
  const mail = s.auth?.mail;
  const action = mode === "forgot" && !mail ? "recover" : mode;
  const recover = action === "recover",
    register = action === "register",
    login = action === "login",
    link = ["verify", "reset-password"].includes(action);
  const newPass = action === "reset-password" || recover;
  const done = () => route(community ? "/community/" + next : "/dashboard");
  const submit = async (e) => {
    const b = values(e);
    wait(true);
    await run(async () => {
      if ("confirm" in b && b.confirm !== b.password)
        throw new Error("Passwords must match.");
      const result = await api(action, { ...b, code: location.hash.slice(1) });
      if (result.mailed) return send(true);
      if (result.recovery) setKey(result.recovery);
      if (community) await api("join", { cid: next });
      await refresh();
      if (!result.recovery) done();
    });
    wait(false);
  };
  return (
    <div className="auth">
      <section className="panel narrow">
        {key ? (
          <Recovery value={key} done={done} />
        ) : mailed ? (
          <>
            <MailCheck size={40} />
            <h1>Check your inbox</h1>
            <p>
              If your account is eligible, a link has been sent to your email.
              It expires in 30 minutes.
            </p>
            <a href="/login">Return to login</a>
          </>
        ) : (
          <>
            <h1>{authPages[mode]}</h1>
            {community && <p>Join {label(community)} to begin counting.</p>}
            {register && mail && (
              <p>
                We’ll send you a link to verify your email before your first
                login.
              </p>
            )}
            {register && !mail && (
              <p>
                Sign up with your email and a password. You’ll get a recovery
                code after signup.
              </p>
            )}
            {recover && (
              <p>
                Enter your email and the private code saved at signup or in
                account settings. You’ll receive a new code after resetting your
                password.
              </p>
            )}
            {action === "verify" && (
              <p>Confirm your password to activate your account.</p>
            )}
            {action === "forgot" && (
              <p>Enter your email address to request a password reset link.</p>
            )}
            {action === "resend" && !mail ? (
              <p>
                Email verification is currently unavailable. You can{" "}
                <a href="/login">log in with your password</a>.
              </p>
            ) : (
              <form onSubmit={submit}>
                {register && (
                  <Field
                    title="Full name"
                    name="name"
                    autoComplete="name"
                    required
                    maxLength={80}
                  />
                )}
                {!link && (
                  <Field
                    title="Email address"
                    name="email"
                    type="email"
                    autoComplete={login ? "username" : "email"}
                    required
                    maxLength={254}
                  />
                )}
                {recover && (
                  <Field
                    title="Recovery code"
                    name="recovery"
                    autoComplete="off"
                    spellCheck={false}
                    required
                    maxLength={80}
                  />
                )}
                {(login || register || link || recover) && (
                  <Field
                    title={newPass ? "New password" : "Password"}
                    name="password"
                    type="password"
                    autoComplete={
                      login || action === "verify"
                        ? "current-password"
                        : "new-password"
                    }
                    minLength={10}
                    maxLength={256}
                    placeholder="At least 10 characters"
                    required
                  />
                )}
                {(register || newPass) && (
                  <Field
                    title="Confirm password"
                    name="confirm"
                    type="password"
                    autoComplete="new-password"
                    required
                  />
                )}
                {login && (
                  <div className="line wrap">
                    <CheckBox name="remember" title="Remember me" />
                    <a href="/forgot">Forgot password?</a>
                  </div>
                )}
                {register && (
                  <p className="small">
                    Only your anonymous participant ID appears on leaderboards
                    by default. Read our <a href="/privacy">privacy policy</a>.
                  </p>
                )}
                <button disabled={busy}>
                  {busy
                    ? "Please wait…"
                    : action === "forgot"
                      ? "Send reset link"
                      : action === "resend"
                        ? "Send verification link"
                        : recover
                          ? "Reset password"
                          : authPages[action]}
                </button>
              </form>
            )}
            {recover && (
              <p className="small">
                If you’re still signed in on another device, you can generate a
                new code in Settings using your current password.
              </p>
            )}
            {action === "forgot" && <a href="/recover">Use a recovery code</a>}
            <p>
              {login ? "New here? " : "Already registered? "}
              <a href={(login ? "/register" : "/login") + suffix}>
                {login ? "Create an account" : "Log in"}
              </a>
            </p>
            {login && mail && (
              <a className="small" href="/resend">
                Resend verification email
              </a>
            )}
          </>
        )}
      </section>
    </div>
  );
}
function Security({ ctx }) {
  const { s, run, notify, refresh } = ctx;
  const [key, show] = useState("");
  const [busy, set] = useState(false);
  const submit = (action) => async (e) => {
    const form = e.currentTarget,
      b = values(e);
    set(true);
    await run(async () => {
      if (action === "change-password" && b.password !== b.confirm)
        throw new Error("Passwords must match.");
      const reply = await api(action, b);
      form.reset();
      if (reply.recovery) show(reply.recovery);
      else notify("Password changed. Other sessions have been signed out.");
      await refresh();
    });
    set(false);
  };
  return (
    <div className="security">
      <details>
        <summary>Change password</summary>
        <form onSubmit={submit("change-password")}>
          <Field
            title="Current password"
            name="current"
            type="password"
            autoComplete="current-password"
            required
          />
          <Field
            title="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={10}
            maxLength={256}
            required
          />
          <Field
            title="Confirm new password"
            name="confirm"
            type="password"
            autoComplete="new-password"
            required
          />
          <button disabled={busy}>Save password</button>
        </form>
      </details>
      <details>
        <summary>Recovery code</summary>
        {key ? (
          <Recovery value={key} done={() => show("")} />
        ) : (
          <>
            <p className="small">
              {s.user.hasRecovery
                ? "Generating a new code invalidates your previous code."
                : "Create a recovery code so you can reset your password if you forget it."}
            </p>
            <form onSubmit={submit("new-recovery")}>
              <Field
                title="Current password"
                name="current"
                type="password"
                required
                autoComplete="current-password"
              />
              <button disabled={busy}>Generate recovery code</button>
            </form>
          </>
        )}
      </details>
    </div>
  );
}
export function Personal({ ctx, path }) {
  const { s, run, notify, refresh } = ctx;
  const { user: u, personal: p } = s;
  const [del, setDel] = useState(false);
  if (!p) return <p>Loading your records…</p>;
  const today = p.history.find((row) => row.day === s.clock.day) || {};
  const dashboard = path === "/dashboard";
  const settings = path === "/settings";
  if (settings)
    return (
      <div className="panel narrow">
        <h1>Account settings</h1>
        <form
          onSubmit={(e) => {
            const v = values(e);
            run(async () => {
              await api("preferences", v);
              await refresh();
              notify("Preferences saved.");
            });
          }}
        >
          <Field
            title="Public display name"
            name="display"
            defaultValue={u.display}
            required
            maxLength={60}
          />
          <CheckBox
            title={"Show my participant ID (" + u.id + ") instead"}
            name="anon"
            defaultChecked={!!u.anon}
          />
          <button>Save changes</button>
        </form>
        {!u.verified && (s.auth.mail || onHatchable) && (
          <p>
            <a href="/resend">Verify my email address</a>
          </p>
        )}
        <Security ctx={ctx} />
        <button className="plain danger" onClick={() => setDel(true)}>
          Delete account
        </button>
        {del && (
          <Modal
            close={() => setDel(false)}
            title="Delete account permanently?"
          >
            <p>
              Your account, memberships and all personal counts will be deleted.
              This cannot be undone.
            </p>
            <form
              onSubmit={(e) => {
                const b = values(e);
                run(async () => {
                  await api("delete", b);
                  await refresh();
                  route("/");
                });
              }}
            >
              <Field
                name="password"
                title="Confirm password"
                type="password"
                required
              />
              <div className="actions">
                <button
                  type="button"
                  className="outline"
                  onClick={() => setDel(false)}
                >
                  Cancel
                </button>
                <button className="red">Delete permanently</button>
              </div>
            </form>
          </Modal>
        )}
      </div>
    );
  return (
    <>
      <div className="line wrap sectionTitle">
        <h1>
          {dashboard
            ? "Assalamu Alaikum, " + u.name
            : path === "/history"
              ? "Contribution history"
              : u.display}
        </h1>
        <Timer state={s} />
      </div>
      {!dashboard && (
        <p>
          {u.id} · Registered {date(u.created)} · {u.email}
        </p>
      )}
      <div className="tabs">
        <a href="/dashboard">Dashboard</a>
        <a href="/profile">Profile</a>
        <a href="/history">History</a>
        <a href="/settings">Settings</a>
      </div>
      <Metrics
        items={[
          [
            dashboard ? "Total today" : "All time",
            fmt(dashboard ? today.total : sum(p.history)),
          ],
          [
            dashboard ? "Darood today" : "All Darood",
            fmt(dashboard ? today.darood : sum(p.history, "darood")),
          ],
          [
            dashboard ? "Zikr today" : "All Zikr",
            fmt(dashboard ? today.zikr : sum(p.history, "zikr")),
          ],
          [
            dashboard ? "Communities" : "Today",
            dashboard
              ? p.ratings.filter((r) => r.active).length
              : fmt(today.total),
          ],
          ["Participation streak", p.streak + " days"],
          ["Consistency", <Rating score={p.rating} />],
        ]}
      />
      {dashboard && !u.hasRecovery && !s.auth?.mail && !onHatchable && (
        <p>
          Keep access to your account.{" "}
          <a href="/settings">Create a recovery code in Settings</a>.
        </p>
      )}
      {dashboard ? (
        <>
          <div className="line wrap sectionTitle">
            <h2>My Communities</h2>
            <a href="/communities">Explore Communities</a>
          </div>
          {s.groups.some((g) => g.active && g.joined) ? (
            <Cards state={s} own />
          ) : (
            <div className="panel">
              <p>Join a daily challenge to start counting.</p>
              <a href="/communities" className="btn">
                Join a Challenge
              </a>
            </div>
          )}
        </>
      ) : (
        <>
          {path === "/profile" && (
            <div className="panel">
              <h2>My Communities</h2>
              {p.ratings.map((r) => (
                <p className="line" key={r.cid}>
                  {r.name} · {fmt(r.target)}
                  {r.active ? "" : " (left)"}
                  <Rating score={r.rating} />
                </p>
              ))}
              <p className="small">
                Consistency reflects days of participation over up to {s.window}{" "}
                eligible days.
              </p>
            </div>
          )}
          <div className="panel">
            <h2>Daily contributions</h2>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Darood</th>
                    <th>Zikr</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {p.history.map((r) => (
                    <tr key={r.day}>
                      <td>{r.label}</td>
                      <td>{fmt(r.darood)}</td>
                      <td>{fmt(r.zikr)}</td>
                      <td>{fmt(r.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!p.history.length && <p>No recitations recorded yet.</p>}
          </div>
        </>
      )}
    </>
  );
}
