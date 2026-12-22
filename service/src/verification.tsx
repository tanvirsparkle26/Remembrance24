import React, { useState } from "react";
import { Field, api, route, values } from "./common";
import { MailCheck, ShieldCheck } from "lucide-react";
export const onHatchable =
  typeof window !== "undefined" && !!(window as any).R24_HOSTED;
export function EmailCode({ mode, ctx }) {
  const sdk = (window as any).hatchable?.auth;
  const [address, setAddress] = useState(""),
    [busy, setBusy] = useState(false),
    [verified, setVerified] = useState(false);
  const [error, report] = useState(""),
    [resent, resend] = useState(false);
  const reg = mode === "register",
    forgot = mode === "forgot",
    member = ctx.s.user;
  const next = new URLSearchParams(location.search).get("next");
  const valid = ctx.s.groups.some((g) => g.active && g.id === next);
  const title = reg
    ? "Create an account"
    : forgot
      ? "Reset your password"
      : "Verify your email";
  const run = async (fn) => {
    if (busy) return;
    report("");
    setBusy(true);
    try {
      if (!sdk)
        throw new Error("Email service unavailable. Please reload this page.");
      await fn();
    } catch (e: any) {
      report(e?.message || "Unable to verify this email. Please retry.");
    } finally {
      setBusy(false);
    }
  };
  const send = async (email) => {
    await sdk.startLogin({ email });
    setAddress(email);
    resend(!!address);
  };
  const submit = (e) => {
    const b = values(e);
    run(async () => {
      if (!address) {
        await send(String(b.email).trim().toLowerCase());
        return;
      }
      if (!verified) {
        await sdk.verifyCode({ email: address, code: String(b.code).trim() });
        setVerified(true);
        if (reg || forgot || member?.email !== address) return;
      }
      if ((reg || forgot) && b.confirm !== b.password)
        throw Error("Passwords must match.");
      await api(
        reg ? "email-register" : forgot ? "email-reset" : "email-verify",
        { email: address, password: b.password, name: b.name },
      );
      await sdk.signOut().catch(() => {});
      if (valid) await api("join", { cid: next });
      await ctx.refresh();
      route(valid ? "/community/" + next : "/dashboard");
    });
  };
  return (
    <div className="auth">
      <section className="panel narrow">
        {address &&
          (verified ? <ShieldCheck size={38} /> : <MailCheck size={38} />)}
        <h1>{address && !verified ? "Check your inbox" : title}</h1>
        <p>
          {!address
            ? "We’ll send you a six-digit code to confirm your email address."
            : verified
              ? "Email confirmed · " + address
              : "Enter the code sent to " + address + "."}
        </p>
        <form key={verified ? "finish" : address || "start"} onSubmit={submit}>
          {!address ? (
            <Field
              title="Email address"
              type="email"
              required
              autoComplete="email"
              name="email"
              defaultValue={!reg ? member?.email : ""}
              maxLength={254}
            />
          ) : !verified ? (
            <Field
              title="Verification code"
              required
              name="code"
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              placeholder="000000"
            />
          ) : (
            <>
              {reg && (
                <Field
                  title="Full name"
                  name="name"
                  autoComplete="name"
                  required
                  maxLength={80}
                />
              )}
              {(reg || forgot || member?.email !== address) && (
                <Field
                  title={forgot ? "New password" : "Password"}
                  type="password"
                  name="password"
                  required
                  minLength={10}
                  maxLength={256}
                  autoComplete={
                    forgot || reg ? "new-password" : "current-password"
                  }
                  placeholder="At least 10 characters"
                />
              )}
              {(reg || forgot) && (
                <Field
                  title="Confirm password"
                  name="confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={10}
                />
              )}
              {reg && (
                <p className="small">
                  Your email is private. Other members see your participant ID
                  by default. <a href="/privacy">Privacy policy</a>
                </p>
              )}
            </>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button disabled={busy}>
            {busy
              ? "Please wait…"
              : !address
                ? "Send verification code"
                : verified
                  ? title
                  : "Verify code"}
          </button>
        </form>
        {address && !verified && (
          <div className="line wrap">
            <button
              className="plain"
              disabled={busy}
              onClick={() => run(() => send(address))}
            >
              {resent ? "Code sent · Resend" : "Resend code"}
            </button>
            <button
              className="plain"
              disabled={busy}
              onClick={() => {
                setAddress("");
                report("");
                resend(false);
              }}
            >
              Change email
            </button>
          </div>
        )}
        <p className="small">
          {forgot && (
            <>
              <a href="/recover">Use a recovery code</a> ·{" "}
            </>
          )}
          <a href={"/login" + (valid ? "?next=" + next : "")}>
            Log in with password
          </a>
        </p>
      </section>
    </div>
  );
}
