import React, { useState, useEffect, useRef } from "react";
import { Check, Plus, RotateCcw, CloudUpload, Users } from "lucide-react";
import {
  fmt,
  api,
  Progress,
  Reading,
  Timer,
  Board,
  Pager,
  Modal,
  label,
  route,
} from "./common";

// The browser only holds unacknowledged operations. The ledger lives on the server.
const prefix = "r24.pending.";
function pending(uid) {
  return Object.keys(localStorage)
    .filter((k) => k.startsWith(prefix + uid + "."))
    .map((k) => {
      try {
        return JSON.parse(localStorage.getItem(k));
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => a.time - b.time);
}
export function useQueue(s, refresh, notify, version) {
  const [waiting, setWaiting] = useState([]),
    [retry, setRetry] = useState(false);
  const busy = useRef(false);
  const uid = s?.user?.id;
  const latest = useRef(s);
  latest.current = s;
  const failures = useRef(0);
  async function drain() {
    if (busy.current || !uid) return;
    busy.current = true;
    try {
      let entry;
      while (latest.current?.user?.id === uid && (entry = pending(uid)[0])) {
        const key = prefix + uid + "." + entry.op;
        try {
          const result = await api(entry.action, entry);
          const g = latest.current.groups.find((g) => g.id === entry.cid);
          if (g && entry.day === latest.current.clock.day) {
            version.current++;
            const before = g.total;
            Object.assign(g, result);
            if ([100, 500, 1000].includes(g.mine))
              notify(fmt(g.mine) + " recitations recorded today.");
            else if (
              [0.25, 0.5, 0.75, 1].some(
                (x) => before < g.target * x && g.total >= g.target * x,
              )
            )
              notify(
                "Your community has reached " +
                  Math.floor((g.total / g.target) * 4) * 25 +
                  "% of its goal.",
              );
          }
          failures.current = 0;
          setRetry(false);
        } catch (e: any) {
          if (!e.status || [401, 429].includes(e.status) || e.status >= 500) {
            failures.current++;
            setRetry(true);
            return;
          }
          notify(e.message + " The unsaved change was not counted.", true);
        }
        localStorage.removeItem(key);
        setWaiting(pending(uid));
      }
    } finally {
      busy.current = false;
    }
    await refresh();
  }
  useEffect(() => {
    if (!uid) {
      setWaiting([]);
      setRetry(false);
      return;
    }
    const sync = () => {
      const p = pending(uid);
      setWaiting(p);
      if (p.length) drain();
    };
    sync();
    const id = setInterval(() => {
      if (pending(uid).length) sync();
    }, 4000);
    window.addEventListener("online", sync);
    window.addEventListener("storage", sync);
    return () => {
      clearInterval(id);
      window.removeEventListener("online", sync);
      window.removeEventListener("storage", sync);
    };
  }, [uid, s?.clock.day]);
  function tap(cid, action) {
    if (performance.now() - s.received >= s.clock.end - s.clock.now) {
      refresh();
      notify("A new challenge day is starting. Try again in a moment.");
      return;
    }
    const op = crypto.randomUUID();
    const item = { op, uid, cid, action, day: s.clock.day, time: Date.now() };
    try {
      localStorage.setItem(prefix + uid + "." + op, JSON.stringify(item));
      setWaiting(pending(uid));
      version.current++;
      drain();
    } catch {
      notify(
        "Unable to queue this tap. Allow device storage and try again.",
        true,
      );
    }
  }
  return { waiting, tap, retry };
}
export function Community({ ctx, g }) {
  const {
    s,
    run,
    refresh,
    queue,
    members,
    setMembers,
    memberPage,
    setMemberPage,
  } = ctx;
  const [modal, setModal] = useState(""),
    [joining, setJoining] = useState(false);
  if (!g || !g.active)
    return (
      <div className="container page">
        <h2>Community unavailable</h2>
        <a href="/communities">Browse active communities</a>
      </div>
    );
  const ops = queue.waiting.filter(
    (o) => o.day === s.clock.day && o.cid === g.id,
  );
  const mine = ops.reduce(
    (total, o) => (o.action === "reset" ? 0 : total + 1),
    g.mine,
  );
  const display = { ...g, mine, total: g.total - g.mine + mine };
  const join = async (a) => {
    setJoining(true);
    await run(async () => {
      await api(a, { cid: g.id });
      await refresh();
      setModal("");
    });
    setJoining(false);
  };
  return (
    <div
      className={"detail " + g.category + (g.photo ? " photo" : "")}
      style={
        g.photo
          ? {
              backgroundImage:
                "linear-gradient(#002f29a6,#00271ed4),url(/api/photo/" +
                g.category +
                ")",
            }
          : {}
      }
    >
      <div className="container page">
        <div className="line wrap detailtitle">
          <div>
            <h1>{label(g)}</h1>
            <p>{g.description}</p>
          </div>
          <Timer state={s} />
        </div>
        <div className="split">
          <div className="panel centered counter">
            <Reading r={g} />
            {g.joined ? (
              <>
                <h3>
                  My {g.category === "darood" ? "Darood" : "Zikr"} contribution
                </h3>
                <strong className="count">{fmt(mine)}</strong>
                <button
                  className="plus"
                  aria-label="Record one recitation"
                  onClick={() => queue.tap(g.id, "increment")}
                >
                  <Plus size={60} strokeWidth={1.8} />
                </button>
                <p>Each press records one recitation.</p>
                <div className="saved">
                  {ops.length ? (
                    <>
                      <CloudUpload size={16} />
                      {queue.retry ? "Waiting to reconnect" : "Saving"} ·{" "}
                      {ops.length} pending
                    </>
                  ) : (
                    <>
                      <Check size={16} />
                      Saved
                    </>
                  )}
                </div>
                <button
                  className="plain"
                  disabled={!mine || !!ops.length}
                  onClick={() => setModal("reset")}
                >
                  <RotateCcw size={16} />
                  Reset
                </button>
              </>
            ) : (
              <>
                <h2>Join today’s challenge</h2>
                <p>
                  Count at your own pace. Your progress is saved to your
                  account.
                </p>
                {s.user ? (
                  <button disabled={joining} onClick={() => join("join")}>
                    Join Community
                  </button>
                ) : (
                  <div className="actions">
                    <a className="btn" href={"/register?next=" + g.id}>
                      Join Community
                    </a>
                    <a href={"/login?next=" + g.id}>Log in</a>
                  </div>
                )}
              </>
            )}
          </div>
          <div>
            <section className="panel">
              <h2>Community progress</h2>
              <p>Daily goal · {fmt(g.target)}</p>
              <Progress g={display} />
              <div className="line wrap">
                <button className="plain" onClick={() => setMembers(!members)}>
                  <Users size={18} />
                  {fmt(g.members)} members
                </button>
                {!!g.joined && (
                  <button
                    className="plain danger"
                    disabled={!!ops.length}
                    onClick={() => setModal("leave")}
                  >
                    Leave community
                  </button>
                )}
              </div>
              {members && (
                <div>
                  <h3>Community members</h3>
                  {s.members?.slice(0, 30).map((m, i) => (
                    <p className="line" key={i}>
                      {m.name}
                      <b>{fmt(m.score)}</b>
                    </p>
                  ))}
                  {!s.members?.length && <p>No members yet.</p>}
                  <Pager
                    page={memberPage}
                    set={setMemberPage}
                    more={s.members?.length > 30}
                  />
                </div>
              )}
            </section>
            <Board ctx={ctx} />
          </div>
        </div>
      </div>
      {modal && (
        <Modal
          title={modal === "reset" ? "Reset contribution?" : "Leave community?"}
          close={() => setModal("")}
        >
          <p>
            {modal === "reset"
              ? "Are you sure you want to reset your contribution to zero? This will remove your current contribution from this community's daily total."
              : "Your saved contributions will remain in today’s total and your history. You can rejoin later."}
          </p>
          <div className="actions">
            <button className="outline" onClick={() => setModal("")}>
              Cancel
            </button>
            <button
              className="red"
              disabled={joining}
              onClick={() => {
                if (modal === "reset") {
                  queue.tap(g.id, "reset");
                  setModal("");
                } else join("leave");
              }}
            >
              {modal === "reset" ? "Yes, Reset" : "Leave community"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
