import React, { useState, useEffect } from "react";
import {
  Activity,
  AlertCircle,
  Archive,
  ArchiveRestore,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Clock3,
  Database,
  FileClock,
  Globe,
  Image,
  LayoutDashboard,
  LockKeyhole,
  Mail,
  MessageSquare,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Users,
  UserRound,
  ScrollText,
  Medal,
  Send,
  X,
} from "lucide-react";
import {
  Field,
  api,
  fmt,
  route,
  values,
  label,
  sum,
  Timer,
  Pager,
  Modal,
  date,
} from "./common";
import { onHatchable } from "./verification";
const items: any[] = [
  ["", "Overview", LayoutDashboard],
  ["users", "Members", Users],
  ["communities", "Communities", Globe],
  ["messages", "Messages", MessageSquare],
  ["darood", "Darood Sharif", BookOpen],
  ["zikr", "Zikr", ScrollText],
  ["settings", "Backgrounds", Image],
  ["challenge-settings", "Schedule", Clock3],
  ["leaderboards", "Leaderboards", Medal],
  ["contributions", "Contributions", BarChart3],
  ["audit-logs", "Audit log", FileClock],
  ["email", "Email settings", Mail],
  ["diagnostics", "Diagnostics", Activity],
];
const link = (k) => "/admin" + (k ? "/" + k : "");
const when = (t) => (t ? new Date(t).toLocaleString() : "None yet");
export function Panel({ tab, children, reload, busy, data, ctx }) {
  return (
    <div className="ops">
      <aside>
        <div className="op-title">
          <ShieldCheck size={22} />
          Administration
        </div>
        <select
          aria-label="Admin section"
          value={tab}
          onChange={(e) => route(link(e.target.value))}
        >
          {items.map(([k, title]) => (
            <option key={k} value={k}>
              {title}
            </option>
          ))}
        </select>
        <nav aria-label="Administration">
          {items.map(([k, title, Icon], i) => (
            <React.Fragment key={k}>
              {[0, 4, 8, 11].includes(i) && (
                <span className="op-group">
                  {
                    {
                      0: "Workspace",
                      4: "Content & schedule",
                      8: "Activity",
                      11: "System",
                    }[i]
                  }
                </span>
              )}
              <a aria-current={tab === k ? "page" : undefined} href={link(k)}>
                <Icon size={18} />
                {title}
                {k === "messages" && data?.stats?.unread > 0 && (
                  <b>{data.stats.unread}</b>
                )}
              </a>
            </React.Fragment>
          ))}
        </nav>
      </aside>
      <div className="op-main">
        <div className="line wrap op-head">
          <div>
            <h1>{items.find(([k]) => k === tab)?.[1] || "Administration"}</h1>
            <span className="small">
              {ctx.s.clock.label} · {ctx.s.zone}
            </span>
          </div>
          <button className="outline" disabled={busy} onClick={reload}>
            <RefreshCw size={16} className={busy ? "spin" : ""} />
            {busy ? "Refreshing" : "Refresh"}
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
function Status({ ok, children }) {
  return (
    <span className={"op-chip " + (ok ? "" : "warn")}>
      {ok ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
      {children}
    </span>
  );
}
export function Overview({ ctx, data }) {
  const { s } = ctx,
    stats = data.stats;
  const days = Array.from({ length: 7 }, (_, i) => {
    const n = i - 6;
    return {
      label: new Intl.DateTimeFormat("en", {
        weekday: "short",
        timeZone: s.zone,
      }).format(s.clock.start + n * 86400000),
      total: data.daily.find((d) => d.day === s.clock.day + n)?.total || 0,
    };
  });
  const peak = Math.max(1, ...days.map((d) => d.total));
  const total = sum(s.groups);
  const codes = onHatchable && s.auth.codes;
  return (
    <>
      <div className="op-metrics">
        {[
          [
            "Recitations today",
            fmt(total),
            Activity,
            "Across all four communities",
          ],
          [
            "Active today",
            fmt(stats.participants),
            UserRound,
            fmt(stats.users) + " registered members",
          ],
          [
            "New members",
            fmt(stats.registrations),
            Users,
            fmt(stats.verified) + " verified in total",
          ],
          [
            "Goals reached",
            s.groups.filter((g) => g.total >= g.target).length + " / 4",
            CheckCircle2,
            s.groups.filter((g) => g.active).length + " enabled",
          ],
        ].map(([title, val, Icon, desc]: any) => (
          <section key={title}>
            <div className="line">
              {title}
              <Icon size={19} />
            </div>
            <strong>{val}</strong>
            <span>{desc}</span>
          </section>
        ))}
      </div>
      <div className="op-grid">
        <section className="panel">
          <div className="line wrap">
            <h2>Daily recitations</h2>
            <span className="small">Last 7 days</span>
          </div>
          <div className="op-chart">
            {days.map((d, i) => (
              <div key={i}>
                <span>{fmt(d.total)}</span>
                <i style={{ height: Math.max(2, (d.total * 125) / peak) }} />
                <span>{d.label}</span>
              </div>
            ))}
          </div>
          <div className="line wrap small">
            <span>
              Darood today{" "}
              <b>{fmt(sum(s.groups.filter((g) => g.category === "darood")))}</b>
            </span>
            <span>
              Zikr today{" "}
              <b>{fmt(sum(s.groups.filter((g) => g.category === "zikr")))}</b>
            </span>
          </div>
        </section>
        <section className="panel system">
          <h2>Site health</h2>
          <a href="/admin/diagnostics">
            Database<Status ok>Connected</Status>
          </a>
          <a href="/admin/email">
            Email
            <Status ok={codes || data.mail.enabled}>
              {codes
                ? "Email codes"
                : data.mail.enabled
                  ? "Configured"
                  : "Setup needed"}
            </Status>
          </a>
          <a href="/admin/diagnostics">
            Errors in 24h
            <Status ok={!stats.errors}>{fmt(stats.errors)} logged</Status>
          </a>
          <a href="/admin/messages">
            Messages<span>{fmt(stats.unread)} open</span>
          </a>
        </section>
      </div>
      <section className="panel">
        <div className="line wrap">
          <h2>Today’s challenges</h2>
          <Timer state={s} />
        </div>
        {s.groups.map((g) => (
          <a
            className="op-community"
            key={g.id}
            href={g.active ? "/community/" + g.id : "/admin/communities"}
          >
            <img
              src={g.category === "darood" ? "/dome.svg" : "/kaaba.svg"}
              alt=""
            />
            <span>
              {label(g)}
              <small>
                {g.active ? fmt(g.participants) + " active" : "Disabled"}
              </small>
            </span>
            <div>
              <div className="line">
                <span>
                  {fmt(g.total)} / {fmt(g.target)}
                </span>
                <b>
                  {Number(Math.min(100, (100 * g.total) / g.target).toFixed(2))}
                  %
                </b>
              </div>
              <div className="track">
                <div
                  style={{
                    width: Math.min(100, (100 * g.total) / g.target) + "%",
                  }}
                />
              </div>
            </div>
          </a>
        ))}
      </section>
    </>
  );
}
export function MailSetup({ ctx, data, save, busy }) {
  const m = data.mail;
  const [provider, setProvider] = useState("Brevo");
  const [edit, setEdit] = useState(false);
  const [disable, setDisable] = useState(false);
  const codes = onHatchable && ctx.s.auth.codes;
  const owner = ctx.s.user.email;
  return (
    <>
      <section className="panel">
        <div className="line wrap">
          <h2>Verification & password reset</h2>
          <Status ok={codes || m.enabled}>
            {codes
              ? "Email codes enabled"
              : m.enabled
                ? "Email links enabled"
                : "Setup needed"}
          </Status>
        </div>
        {codes ? (
          <>
            <p>
              Hatchable sends a six-digit code for new accounts and forgotten
              passwords. Returning members sign in using their Remembrance24
              password.
            </p>
            <p className="small">
              Codes are sent by Hatchable and count against its daily email
              allowance. You can request a code from the password recovery page
              to test delivery without changing your password.
            </p>
            <a className="btn outline" target="_blank" href="/forgot">
              Open recovery page
            </a>
          </>
        ) : (
          <p>
            {m.enabled
              ? "New accounts require email verification. Members can request a reset link from the login page."
              : "This address currently uses immediate signup and private recovery codes. Connect a sender below to enable email links."}
          </p>
        )}
      </section>
      <section className="panel">
        <div className="line wrap">
          <h2>
            {codes
              ? "Optional email links for the original site"
              : "Email sender"}
          </h2>
          {m.active && <Status ok>{m.active.provider}</Status>}
        </div>
        {m.active && (
          <>
            <p>{m.active.sender}</p>
            <div className="actions wrap">
              <button
                disabled={busy}
                onClick={() =>
                  save("email-test", {}, "Test email accepted by the provider.")
                }
              >
                <Send size={16} />
                Send test to me
              </button>
              <button className="outline" onClick={() => setEdit(!edit)}>
                Change sender
              </button>
              {!m.active.runtime && (
                <button
                  className="plain danger"
                  onClick={() => setDisable(!disable)}
                >
                  Disconnect
                </button>
              )}
            </div>
          </>
        )}
        {disable && (
          <form
            onSubmit={(e) =>
              save("email-disable", values(e), "Saved sender removed.")
            }
          >
            <Field
              type="password"
              name="current"
              title="Confirm administrator password"
              autoComplete="current-password"
              required
            />
            <button className="red" disabled={busy}>
              Disconnect sender
            </button>
          </form>
        )}
        {m.pending && (
          <form
            onSubmit={(e) =>
              save("email-confirm", values(e), "Account emails enabled.")
            }
          >
            <p>
              Enter the 10-character code sent to {owner} to activate{" "}
              {m.pending.sender}. Expires at {when(m.pending.expires)}.
            </p>
            <Field
              title="Confirmation code"
              name="code"
              required
              autoComplete="one-time-code"
              maxLength={10}
            />
            <button disabled={busy}>Enable email links</button>
          </form>
        )}
        {(!m.active || edit) && !m.pending && (
          <>
            <p>
              Choose a provider and verify a sender with them. A test goes only
              to your administrator email. Activation requires the code from
              that message.
            </p>
            {!m.canConfigure ? (
              <p>
                Hosting configuration is incomplete. Check the site URL and
                encryption key.
              </p>
            ) : (
              <form
                onSubmit={(e) =>
                  save(
                    "email-connect",
                    values(e),
                    "Test requested. Check your inbox.",
                  )
                }
              >
                <label>
                  Provider
                  <select
                    name="provider"
                    value={provider}
                    onChange={(e) => setProvider(e.target.value)}
                  >
                    <option>Brevo</option>
                    <option>Resend</option>
                  </select>
                </label>
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href={
                    provider === "Brevo"
                      ? "https://app.brevo.com/settings/keys/api"
                      : "https://resend.com/api-keys"
                  }
                >
                  Open {provider} API keys
                </a>
                <Field
                  type="email"
                  title="Verified sender address"
                  name="sender"
                  autoComplete="off"
                  required
                />
                <Field
                  type="password"
                  title={provider + " API key"}
                  name="apiKey"
                  autoComplete="new-password"
                  required
                />
                <span className="small">
                  Keys are encrypted on the server and never displayed after
                  saving.
                </span>
                <Field
                  type="password"
                  title="Administrator password"
                  name="current"
                  autoComplete="current-password"
                  required
                />
                <button disabled={busy}>Send confirmation to my email</button>
              </form>
            )}
          </>
        )}
      </section>
      <LogPanel
        entries={data.diagnostics.filter((d) => d.category === "email")}
        title="Provider activity"
      />
    </>
  );
}
export function LogPanel({ entries, title }) {
  const [filter, setFilter] = useState(""),
    [only, errors] = useState(false);
  const list = entries.filter(
    (e) =>
      (!only || e.status >= 400) &&
      JSON.stringify(e).toLowerCase().includes(filter.toLowerCase()),
  );
  return (
    <section className="panel">
      <div className="line wrap">
        <h2>{title}</h2>
        <span className="small">{list.length} records</span>
      </div>
      <div className="op-search">
        <input
          type="search"
          placeholder="Search action, details or reference"
          aria-label="Filter activity"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        {title === "System events" && (
          <label className="check">
            <input
              type="checkbox"
              checked={only}
              onChange={(e) => errors(e.target.checked)}
            />
            Errors only
          </label>
        )}
      </div>
      {!list.length && <p>No matching activity.</p>}
      {list.map((item, i) => (
        <details key={item.id || i}>
          <summary>
            {item.status && (
              <Status ok={item.status < 400}>{item.status}</Status>
            )}{" "}
            {item.operation || item.action} ·{" "}
            {item.subject || item.cid || item.category}
            <small>{when(item.at)}</small>
          </summary>
          <p>
            {item.actor || item.uid}
            {item.amount !== undefined
              ? " · " + item.amount + " recitations"
              : ""}
          </p>
          {item.detail && <pre>{pretty(item.detail)}</pre>}
          {(item.id || item.op) && (
            <span className="small">Reference {item.id || item.op}</span>
          )}
        </details>
      ))}
    </section>
  );
}
function pretty(text) {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}
export function Diagnostics({ ctx, data }) {
  const [checks, set] = useState(null),
    [running, start] = useState(false),
    [failure, fail] = useState("");
  const check = async () => {
    start(true);
    fail("");
    try {
      set(await api("admin-check"));
    } catch (e: any) {
      fail(e.message);
    } finally {
      start(false);
    }
  };
  useEffect(() => {
    check();
  }, []);
  const report = () => {
    const href = URL.createObjectURL(
      new Blob(
        [JSON.stringify({ ...checks, events: data.diagnostics }, null, 2)],
        { type: "application/json" },
      ),
    );
    const a = document.createElement("a");
    a.href = href;
    a.download = "remembrance24-diagnostics-" + ctx.s.clock.label + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 1500);
  };
  return (
    <>
      <section className="panel">
        <div className="line wrap">
          <h2>System checks</h2>
          <button disabled={running} onClick={check}>
            <RefreshCw size={16} />
            {running ? "Checking…" : "Run checks"}
          </button>
        </div>
        {failure && (
          <p role="alert" className="form-error">
            {failure}
          </p>
        )}
        {checks && (
          <>
            <p className="small">Last check · {when(checks.checked)}</p>
            <div className="op-row">
              Database response<Status ok>{checks.dbMs} ms</Status>
            </div>
            <div className="op-row">
              Email service
              <Status ok={onHatchable || checks.mail}>
                {onHatchable
                  ? "Hatchable codes"
                  : checks.mail
                    ? "Configured"
                    : "Not configured"}
              </Status>
            </div>
            <div className="op-row">
              Active communities
              <b>
                {checks.enabled} / {checks.communities}
              </b>
            </div>
            <div className="op-row">
              Unexpired sessions<b>{checks.counts.sessions}</b>
            </div>
            <div className="op-row">
              Next reset · your local time<b>{when(checks.clock.end)}</b>
            </div>
            <div className="op-row">
              Latest counter event<b>{when(checks.counts.lastEvent)}</b>
            </div>
            <h3>Counter reconciliation</h3>
            <p className="small">
              Compares today’s stored totals with signed changes from taps and
              resets. Deleted members are excluded.
            </p>
            {checks.groups.map((g) => (
              <div className="op-row" key={g.id}>
                {g.id}
                <Status ok={g.total === g.ledger}>
                  {g.total === g.ledger
                    ? fmt(g.total) + " matched"
                    : fmt(g.total) + " stored · " + fmt(g.ledger) + " logged"}
                </Status>
              </div>
            ))}
            <button className="outline" onClick={report}>
              Download diagnostics
            </button>
            <p className="small">
              The report excludes member profiles, passwords, API keys and
              session tokens.
            </p>
          </>
        )}
      </section>
      <LogPanel title="System events" entries={data.diagnostics} />
    </>
  );
}
export function Members({
  ctx,
  data,
  query,
  q,
  page,
  p,
  filter,
  changeFilter,
  save,
  busy,
}) {
  const [person, set] = useState(null);
  const current = data.users.find((u) => u.id === person);
  const [mode, act] = useState("");
  function close() {
    set(null);
    act("");
  }
  return (
    <section className="panel">
      <form
        className="op-search"
        onSubmit={(e) => {
          query(String(values(e).q));
          page(0);
        }}
      >
        <input
          type="search"
          aria-label="Find a member"
          name="q"
          defaultValue={q}
          placeholder="Name, email or ID"
        />
        <select
          aria-label="Filter members"
          value={filter}
          onChange={(e) => {
            changeFilter(e.target.value);
            page(0);
          }}
        >
          <option value="">All members</option>
          <option value="verified">Verified</option>
          <option value="pending">Unverified</option>
          <option value="suspended">Suspended</option>
        </select>
        <button>Search</button>
      </form>
      {data.users.slice(0, 50).map((u) => (
        <button key={u.id} className="op-person" onClick={() => set(u.id)}>
          <span>{u.name.charAt(0)}</span>
          <div>
            {u.name}
            <small>{u.email}</small>
          </div>
          <span>{fmt(u.today)} today</span>
          <Status ok={u.verified && !u.suspended}>
            {u.suspended ? "Suspended" : u.verified ? "Verified" : "Unverified"}
          </Status>
        </button>
      ))}
      {!data.users.length && <p>No matching members.</p>}
      <Pager page={p} set={page} more={data.users.length > 50} />
      {current && (
        <Modal title={current.name} close={close}>
          <p>
            {current.email}
            <br />
            {current.id} · Joined {date(current.created)}
          </p>
          <p>
            {fmt(current.today)} today · {fmt(current.lifetime)} all time
          </p>
          <p>{current.joined?.split(",").join(" · ") || "No memberships"}</p>
          {mode ? (
            <>
              <p>
                {
                  {
                    suspend:
                      "Suspend this account and sign out all its devices?",
                    activate: "Restore access for this member?",
                    revoke:
                      "End all sessions and invalidate outstanding email links?",
                    delete:
                      "Delete this member, their messages and all contributions permanently? This cannot be undone.",
                  }[mode]
                }
              </p>
              <div className="actions">
                <button className="outline" onClick={() => act("")}>
                  Cancel
                </button>
                <button
                  disabled={busy}
                  className={mode === "delete" ? "red" : ""}
                  onClick={async () => {
                    if (await save("user", { mode, id: current.id })) close();
                  }}
                >
                  Confirm {mode}
                </button>
              </div>
            </>
          ) : (
            <>
              {current.id !== ctx.s.user.id && (
                <div className="actions wrap">
                  <button
                    onClick={() =>
                      act(current.suspended ? "activate" : "suspend")
                    }
                  >
                    {current.suspended ? "Reactivate" : "Suspend"}
                  </button>
                  <button className="outline" onClick={() => act("revoke")}>
                    Sign out devices
                  </button>
                  <button
                    className="plain danger"
                    onClick={() => act("delete")}
                  >
                    Delete
                  </button>
                </div>
              )}
              <button onClick={close} className="plain">
                Close
              </button>
            </>
          )}
        </Modal>
      )}
    </section>
  );
}
export function Inbox({ archive, toggle, data, save }) {
  return (
    <section className="panel">
      <div className="line wrap">
        <h2>{archive ? "Archived" : "Inbox"}</h2>
        <button className="outline" onClick={() => toggle(!archive)}>
          {archive ? "Open inbox" : "View archive"}
        </button>
      </div>
      {!data.messages.length && <p>No messages here.</p>}
      {data.messages.map((m) => (
        <article key={m.id} className="op-msg">
          <b>{m.email}</b>
          <small>{when(m.at)}</small>
          <p>{m.body}</p>
          <button
            className="plain"
            onClick={() => save("message", { id: m.id, archive: !archive })}
          >
            {archive ? <ArchiveRestore size={17} /> : <Archive size={17} />}
            {archive ? "Reopen" : "Archive"}
          </button>
        </article>
      ))}
    </section>
  );
}
