import { onHatchable } from "./verification";
import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Menu, X, UserRound, LogOut, ChevronDown, Globe2 } from "lucide-react";
import { Logo, api, Board, Timer, Cards, Field, values, route } from "./common";
import { Home, How } from "./home";
import { Auth, authPages, Personal } from "./account";
import { Community, useQueue } from "./community";
import { Admin } from "./admin";

function Header({ ctx, path }) {
  const { s, run, refresh, queue } = ctx;
  const [menu, open] = useState(false),
    [account, toggle] = useState(false);
  const links = [
    ["/", "Home"],
    ["/communities", "Communities"],
    ["/leaderboard", "Leaderboard"],
    ["/#how", "How it Works"],
  ];
  const logout = () =>
    run(async () => {
      if (queue.waiting.length)
        throw new Error("Wait for pending taps to save before logging out.");
      await api("logout");
      if (onHatchable)
        await (window as any).hatchable?.auth?.signOut().catch(() => {});
      await refresh();
      route("/");
    });
  return (
    <header>
      <div className="container nav">
        <Logo />
        <nav className={menu ? "show" : ""}>
          {links.map(([url, title]) => (
            <a
              key={url}
              className={
                (url === path && !location.hash) ||
                (url === "/communities" && path.startsWith("/community/")) ||
                url === "/" + location.hash
                  ? "active"
                  : ""
              }
              href={url}
            >
              {title}
            </a>
          ))}
          {s?.user ? (
            <a className="mobile" href="/dashboard">
              Dashboard
            </a>
          ) : (
            <a className="mobile" href="/login">
              Log in
            </a>
          )}
        </nav>
        <div className="actions authnav">
          {s?.user ? (
            <>
              <button
                className="profilebtn"
                aria-expanded={account}
                onClick={() => {
                  toggle(!account);
                  open(false);
                }}
              >
                <UserRound size={18} />
                <span>My Account</span>
                <ChevronDown size={15} />
              </button>
              {account && (
                <div className="dropdown">
                  {[
                    "dashboard",
                    "profile",
                    "history",
                    "settings",
                    ...(s.user.admin ? ["admin"] : []),
                  ].map((p) => (
                    <a key={p} href={"/" + p}>
                      {p}
                    </a>
                  ))}
                  <button className="plain" onClick={logout}>
                    <LogOut size={16} />
                    Log out
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <a href="/login" className="login">
                Log in
              </a>
              <a href="/register" className="btn">
                Sign up
              </a>
            </>
          )}
          <button
            className="mobile plain"
            onClick={() => {
              open(!menu);
              toggle(false);
            }}
            aria-label="Menu"
            aria-expanded={menu}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
function Info({ path, ctx }) {
  const { s, run, notify } = ctx;
  if (path === "/about")
    return (
      <>
        <section className="panel">
          <h1>About Remembrance24</h1>
          <p>
            Our shared purpose is to remember Allah together. Four communities
            take part in daily Darood Sharif and Zikr challenges. Choose a goal,
            recite at your own pace and tap once per recitation.
          </p>
          <p>
            Each challenge has its own count. A tap contributes only to the
            community you’re viewing. Your daily total combines all four. Record
            only your own recitations, respect others’ privacy and remember that
            participation numbers never measure faith.
          </p>
          <a href="/communities">Explore Communities</a>
        </section>
        <How />
      </>
    );
  if (path === "/privacy")
    return (
      <section className="panel narrow">
        <h1>Privacy</h1>
        <p>
          We store your name, email, salted password hash, memberships, settings
          and recitation history. An HTTP-only cookie keeps you signed in.
          Unsent taps stay on your device until they sync or the challenge
          expires.
        </p>
        <p>
          Public lists show a participant ID by default. You may choose a
          display name. Counts and consistency are visible alongside it.
          Administrators can review accounts, messages and activity to support
          participants and prevent abuse.
        </p>
        <p>
          Deleting an account removes its profile, memberships, messages and
          personal totals. Audit records may retain a participant ID and
          timestamps. We store a one-way hash of your recovery code. Email
          addresses are used as login names. On Hatchable, a one-time code sent
          to your email confirms ownership for registration and password
          recovery. The email provider processes your address to deliver that
          code.
        </p>
        <a href="/contact">Contact the team</a>
      </section>
    );
  if (path === "/contact")
    return (
      <section className="panel narrow">
        <h1>Contact</h1>
        <p>
          Send a question or report a problem to the Remembrance24
          administrators.
        </p>
        {s.user ? (
          <form
            onSubmit={(e) => {
              const form = e.currentTarget,
                b = values(e);
              run(async () => {
                await api("contact", b);
                form.reset();
                notify("Your message was saved for the administrators.");
              });
            }}
          >
            <Field
              title="Message"
              name="body"
              type="textarea"
              required
              maxLength={2000}
            />
            <button>Send message</button>
          </form>
        ) : (
          <a href="/login">Log in to send a message</a>
        )}
      </section>
    );
  return (
    <section>
      <h1>Page unavailable</h1>
      <a href="/">Go to home</a>
    </section>
  );
}
function Page({ ctx, path }) {
  const { s } = ctx;
  if (path === "/") return <Home ctx={ctx} />;
  if (!s)
    return <div className="container page">Connecting to Remembrance24…</div>;
  if (path.startsWith("/community/"))
    return (
      <Community ctx={ctx} g={s.groups.find((g) => g.id === path.slice(11))} />
    );
  const privateRoute = [
    "/dashboard",
    "/settings",
    "/profile",
    "/history",
  ].includes(path);
  const mode = Object.hasOwn(authPages, path.slice(1))
    ? path.slice(1)
    : !s.user && privateRoute
      ? "login"
      : "";
  if (mode) return <Auth ctx={ctx} mode={mode} />;
  return (
    <div
      className={
        path.startsWith("/admin") && s.user?.admin
          ? "ops-wrap"
          : "container page"
      }
    >
      {path === "/communities" ? (
        <>
          <div className="line wrap sectionTitle">
            <h1>Communities</h1>
            <Timer state={s} />
          </div>
          <p>
            Join one or more daily challenges. Each has an independent counter.
          </p>
          <Cards state={s} />
        </>
      ) : path === "/leaderboard" ? (
        <>
          <div className="line wrap sectionTitle">
            <h1>Leaderboard</h1>
            <Timer state={s} />
          </div>
          <Board ctx={ctx} select />
        </>
      ) : privateRoute ? (
        <Personal ctx={ctx} path={path} />
      ) : path.startsWith("/admin") ? (
        s.user?.admin ? (
          <Admin ctx={ctx} path={path} />
        ) : (
          <section>
            <h1>Administrator access required</h1>
            <a href="/login">Log in</a>
          </section>
        )
      ) : (
        <Info path={path} ctx={ctx} />
      )}
    </div>
  );
}
function App() {
  const [url, setUrl] = useState(location.href),
    path = new URL(url).pathname;
  const [s, set] = useState(null),
    [error, fail] = useState(false),
    [notice, note] = useState(null);
  const [board, setBoard] = useState("all"),
    [page, setPage] = useState(0),
    [members, setMembers] = useState(false),
    [memberPage, setMemberPage] = useState(0);
  const toast = useRef(null),
    version = useRef(0),
    seq = useRef(0),
    latest = useRef(null),
    request = useRef(null);
  const notify = (message, bad = false) => {
    clearTimeout(toast.current);
    note({ message, bad });
    toast.current = setTimeout(() => note(null), bad ? 10000 : 4000);
  };
  const run = async (fn) => {
    try {
      await fn();
    } catch (e: any) {
      notify(e.message, true);
    }
  };
  request.current = {
    page,
    members,
    memberPage,
    board: path.startsWith("/community/")
      ? path.slice(11)
      : ["/leaderboard", "/admin/leaderboards", "/admin"].includes(path)
        ? board
        : null,
    private: ["/dashboard", "/history", "/profile", "/settings"].includes(path),
  };
  async function refresh() {
    const id = ++seq.current,
      v = version.current;
    try {
      const next = await api("state", request.current);
      if (id !== seq.current || v !== version.current) return;
      next.received = performance.now();
      if (latest.current && latest.current.clock.day !== next.clock.day)
        notify("A new challenge day has begun.");
      set(next);
      latest.current = next;
      fail(false);
    } catch (e: any) {
      if (id === seq.current) fail(true);
    }
  }
  const queue = useQueue(s, refresh, notify, version);
  useEffect(() => {
    if (!onHatchable) return;
    const sdk = (window as any).hatchable;
    let t;
    function changed() {
      clearTimeout(t);
      t = setTimeout(() => {
        if (!document.hidden) refresh();
      }, 400);
    }
    const events = sdk?.events?.connect();
    const channel = events?.channel("community");
    channel?.on("updated", changed);
    channel?.on("$reset", changed);
    window.addEventListener("focus", changed);
    return () => {
      clearTimeout(t);
      events?.close?.();
      window.removeEventListener("focus", changed);
    };
  }, []);
  useEffect(() => {
    const change = () => {
      setUrl(location.href);
      setPage(0);
      setMemberPage(0);
      setMembers(false);
      setBoard("all");
      note(null);
      window.scrollTo(0, 0);
    };
    const click = (e) => {
      const a = e.target.closest("a");
      if (
        !a ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.altKey ||
        e.button ||
        a.origin !== location.origin ||
        a.target
      )
        return;
      e.preventDefault();
      if (a.href === location.href) {
        if (location.hash)
          document.getElementById(location.hash.slice(1))?.scrollIntoView();
        else window.scrollTo(0, 0);
      } else route(a.href);
    };
    window.addEventListener("popstate", change);
    document.addEventListener("click", click);
    return () => {
      window.removeEventListener("popstate", change);
      document.removeEventListener("click", click);
    };
  }, []);
  useEffect(() => {
    if (["#communities", "#how"].includes(location.hash))
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
    document.title =
      "Remembrance24 | " +
      (path === "/"
        ? "Daily Darood Sharif & Zikr"
        : path.split("/").pop().replaceAll("-", " "));
  }, [url]);
  useEffect(() => {
    refresh();
    const poll = () => {
      if (!document.hidden) refresh();
    };
    const id = onHatchable
      ? undefined
      : setInterval(poll, path === "/" ? 7000 : 3000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [url, board, page, members, memberPage]);
  useEffect(() => {
    if (s) {
      const t = setTimeout(refresh, s.clock.end - s.clock.now + 100);
      return () => clearTimeout(t);
    }
  }, [s]);
  const ctx = {
    s,
    page,
    setPage,
    board,
    setBoard,
    members,
    setMembers,
    memberPage,
    setMemberPage,
    notify,
    run,
    refresh,
    queue,
  };
  return (
    <>
      <Header ctx={ctx} path={path} key={url} />
      {error && (
        <div className="offline" role="alert">
          Connection interrupted. Retrying automatically.{" "}
          <button onClick={refresh} className="plain">
            Retry now
          </button>
        </div>
      )}
      <main>
        <Page ctx={ctx} path={path} key={url} />
      </main>
      <footer>
        <div className="container line wrap">
          <Logo />
          <div className="actions">
            <a href="/about">About</a>
            <a href="/privacy">Privacy</a>
            <a href="/contact">Contact</a>
          </div>
        </div>
      </footer>
      {notice && (
        <div role="alert" className={"toast " + (notice.bad ? "bad" : "")}>
          {notice.message}
          <button
            className="plain"
            aria-label="Dismiss"
            onClick={() => note(null)}
          >
            <X size={18} />
          </button>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
