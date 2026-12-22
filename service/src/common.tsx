import React, { useEffect, useState, useRef } from "react";
import {
  Check,
  Clock3,
  Users,
  Star,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
export const fmt = (n: number) => Number(n || 0).toLocaleString("en-US");
export const date = (x: number) =>
  new Date(x).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export const sum = (items, field = "total") =>
  items.reduce((a, i) => a + i[field], 0);
export const label = (g) =>
  g.name +
  " " +
  (g.target % 1000 === 0 ? fmt(g.target / 1000) + "K" : fmt(g.target));
export const route = (url: string) => {
  window.history.pushState({}, "", url);
  window.dispatchEvent(new PopStateEvent("popstate"));
};
export async function api(action, data: any = {}) {
  const hosted = !!(window as any).R24_HOSTED;
  const res = await fetch(hosted ? "/api/bridge" : "/api/" + action, {
    method: "POST",
    headers: { "content-type": "application/json", "x-r24": "1" },
    body: JSON.stringify(hosted ? { action, payload: data } : data),
    signal: AbortSignal.timeout(25000),
  });
  if (!res.headers.get("Content-Type")?.includes("application/json"))
    throw new Error("Connection interrupted. Please retry.");
  const out = await res.json();
  if (!res.ok)
    throw Object.assign(new Error(out.error), { status: res.status });
  return out;
}
export function Logo() {
  return (
    <a className="logo" href="/">
      <img src="/mark.svg" width="42" height="45" alt="" />
      <span>
        Remembrance<b>24</b>
      </span>
    </a>
  );
}
export function Timer({ state: s }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, []);
  if (!s.countdown) return null;
  const sec = Math.max(
    0,
    Math.ceil(
      (s.clock.end - s.clock.now - performance.now() + s.received) / 1000,
    ),
  );
  return (
    <div
      className="timer"
      title={"Resets on the " + s.zone + " challenge schedule"}
    >
      <Clock3 size={19} />
      <span>Resets in</span>
      <strong>
        {[Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60]
          .map((v) => String(v).padStart(2, "0"))
          .join(":")}
      </strong>
    </div>
  );
}
export function Progress({ g }) {
  const percent = Math.min(100, (g.total * 100) / g.target);
  return (
    <div className="progress">
      <div className="line">
        <span>
          <strong>{fmt(g.total)}</strong> / {fmt(g.target)}
        </span>
        <b>{Number(percent.toFixed(2))}%</b>
      </div>
      <div
        className="track"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Daily goal"
      >
        <div style={{ width: percent + "%" }} />
      </div>
      <div className="line small">
        <span>
          {g.total >= g.target
            ? "Daily goal reached"
            : fmt(g.target - g.total) + " remaining"}
        </span>
        <span>
          <Users size={16} />
          {fmt(g.participants)}{" "}
          {g.participants === 1 ? "participant" : "participants"}
        </span>
      </div>
    </div>
  );
}
export function Cards({ state: s, own = false }) {
  return (
    <div className="cards">
      {s.groups
        .filter((g) => g.active && (!own || g.joined))
        .map((g) => (
          <article key={g.id} className={"card " + g.category}>
            <a className="cardhead" href={"/community/" + g.id}>
              <img
                className="art"
                alt=""
                src={g.category === "darood" ? "/dome.svg" : "/kaaba.svg"}
              />
              <h3>{g.name}</h3>
              <div>
                {g.target % 1000 === 0
                  ? fmt(g.target / 1000) + "K"
                  : fmt(g.target)}
              </div>
            </a>
            <div className="cardbody">
              {own && (
                <p>
                  My contribution <b>{fmt(g.mine)}</b>
                </p>
              )}
              <Progress g={g} />
              <a
                className={g.joined ? "btn" : "btn outline"}
                href={"/community/" + g.id}
              >
                {g.joined ? "Continue Counting" : "Join Community"}
              </a>
            </div>
          </article>
        ))}
    </div>
  );
}
export function Rating({ score }) {
  return (
    <span className="rating">
      <span className="stars" aria-hidden="true">
        ★★★★★<span style={{ width: score * 20 + "%" }}>★★★★★</span>
      </span>{" "}
      {score.toFixed(1)}/5
    </span>
  );
}
export function Pager({ page, set, more }) {
  return page || more ? (
    <div className="pager">
      <button
        aria-label="Previous page"
        disabled={!page}
        onClick={() => set(page - 1)}
      >
        <ChevronLeft />
      </button>
      Page {page + 1}
      <button
        aria-label="Next page"
        disabled={!more}
        onClick={() => set(page + 1)}
      >
        <ChevronRight />
      </button>
    </div>
  ) : null;
}
export function Board({ ctx, select = false }) {
  const { s, page, setPage, board, setBoard } = ctx;
  const rows = s.board || [];
  return (
    <section className="panel board">
      <div className="line wrap">
        <h2>Daily leaderboard</h2>
        {select && (
          <select
            aria-label="Leaderboard"
            value={board}
            onChange={(e) => {
              setPage(0);
              setBoard(e.target.value);
            }}
          >
            <option value="all">All communities</option>
            {s.groups.map((g) => (
              <option value={g.id} key={g.id}>
                {label(g)}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Rank</th>
              <th>Participant</th>
              <th>Recitations</th>
              <th>Consistency</th>
            </tr>
          </thead>
          <tbody>
            {rows
              .filter(
                (r) =>
                  (r.rank > page * 15 && r.rank <= (page + 1) * 15) || r.me,
              )
              .map((r) => (
                <tr key={r.rank} className={r.me ? "me" : ""}>
                  <td>{r.rank}</td>
                  <td>
                    {r.name}
                    {r.me ? " (you)" : ""}
                  </td>
                  <td>{fmt(r.score)}</td>
                  <td>
                    <Rating score={r.rating} />
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {!rows.length && (
        <p className="empty">No recitations recorded yet today.</p>
      )}
      <Pager page={page} set={setPage} more={rows[0]?.size > (page + 1) * 15} />
      <p className="small">
        Each community counts separately. The overall leaderboard adds all four
        counts. Stars reflect participation on eligible days in the last{" "}
        {s.window} days. They do not measure religious merit or affect rank.
      </p>
    </section>
  );
}
export function Reading({ r }) {
  return r?.arabic ? (
    <div className="reading">
      <div dir="rtl" lang="ar">
        {r.arabic}
      </div>
      {r.latin && <i>{r.latin}</i>}
      <p>{r.english}</p>
      {r.bangla && <p lang="bn">{r.bangla}</p>}
    </div>
  ) : (
    <p>Recite your preferred words of remembrance.</p>
  );
}
export function Modal({ title, children, close }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close} aria-label={title}>
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}
export function Metrics({ items }) {
  return (
    <div className="metrics">
      {items.map(([name, value]) => (
        <div key={name}>
          <span>{name}</span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
export function Field({ title, name, type = "text", ...rest }: any) {
  return (
    <label>
      {title}
      {type === "textarea" ? (
        <textarea name={name} {...rest} />
      ) : (
        <input name={name} type={type} {...rest} />
      )}
    </label>
  );
}
export function CheckBox({ title, name, ...rest }: any) {
  return (
    <label className="check">
      <input type="checkbox" name={name} {...rest} />
      {title}
    </label>
  );
}
export function values(e) {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget));
}
