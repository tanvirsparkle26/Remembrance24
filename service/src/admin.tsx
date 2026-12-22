import {
  Panel,
  Overview,
  Members,
  Inbox,
  LogPanel,
  Diagnostics,
  MailSetup,
} from "./operations";
import React, { useEffect, useState } from "react";
import {
  api,
  values,
  fmt,
  sum,
  Field,
  CheckBox,
  Reading,
  Metrics,
  Board,
  Pager,
  label,
  Modal,
  date,
} from "./common";
function EditReading({ r, category, save }) {
  const [preview, set] = useState(null);
  return (
    <details className="panel">
      <summary dir="auto">
        {r.id
          ? (r.active ? "Active · " : "Inactive · ") + r.arabic
          : "Add " + (category === "darood" ? "Darood Sharif" : "Zikr")}
      </summary>
      <form
        onSubmit={(e) => save("content", { ...values(e), category, id: r.id })}
      >
        {Object.entries({
          arabic: "Arabic",
          latin: "Transliteration",
          english: "English translation",
          bangla: "Bangla translation",
        }).map(([k, title]) => (
          <Field
            title={title}
            key={k}
            name={k}
            type="textarea"
            dir={k === "arabic" ? "rtl" : "auto"}
            required={k === "arabic"}
            maxLength={5000}
            defaultValue={r[k]}
          />
        ))}
        <CheckBox title="Active" name="active" defaultChecked={!!r.active} />
        <CheckBox title="Set as default for both challenges" name="preferred" />
        <div className="actions">
          <button
            type="button"
            className="outline"
            onClick={(e) =>
              set(Object.fromEntries(new FormData(e.currentTarget.form)))
            }
          >
            Preview
          </button>
          <button>Save reading</button>
          {r.id && (
            <button
              type="button"
              className="plain danger"
              onClick={() =>
                confirm("Delete this reading?") &&
                save("content", { ...r, deleted: true })
              }
            >
              Delete
            </button>
          )}
        </div>
      </form>
      {preview && (
        <Modal title="Reading preview" close={() => set(null)}>
          <Reading r={preview} />
          <button onClick={() => set(null)}>Close</button>
        </Modal>
      )}
    </details>
  );
}
export function Admin({ ctx, path }) {
  const tab = path.split("/")[2] || "";
  const { s, run, notify, refresh } = ctx;
  const [data, set] = useState(null),
    [q, query] = useState(""),
    [p, page] = useState(0),
    [rev, bump] = useState(0);
  const [filter, changeFilter] = useState(""),
    [archive, toggle] = useState(false),
    [busy, working] = useState(false),
    [failure, fail] = useState("");
  useEffect(() => {
    let alive = true;
    fail("");
    api("admin", { q, page: p, filter, archive, section: tab })
      .then((d) => {
        if (alive) set(d);
      })
      .catch((e) => {
        if (alive) fail(e.message);
      });
    return () => {
      alive = false;
    };
  }, [p, q, rev, tab, filter, archive]);
  const reload = () => {
    bump((x) => x + 1);
    refresh();
  };
  const save = async (action, v, message = "Changes saved.") => {
    if (busy) return false;
    working(true);
    try {
      await api("admin-" + action, v);
      await refresh();
      bump((x) => x + 1);
      notify(message);
      return true;
    } catch (e: any) {
      notify(e.message, true);
      return false;
    } finally {
      working(false);
    }
  };
  const shell = { ctx, data, tab, busy, reload };
  if (!data)
    return (
      <Panel {...shell}>
        <section className="panel" role="status">
          {failure || "Loading administration…"}
        </section>
      </Panel>
    );
  const { cfg, content } = data;
  const recent =
    tab === "contributions"
      ? data.recent
      : [...data.resets, ...data.audit].sort((a, b) => b.at - a.at);
  return (
    <Panel {...shell}>
      {failure && <p role="alert">{failure}</p>}
      {!tab && <Overview ctx={ctx} data={data} />}
      {tab === "users" && (
        <Members
          {...{
            ctx,
            data,
            q,
            query,
            page,
            p,
            filter,
            changeFilter,
            save,
            busy,
          }}
        />
      )}
      {tab === "messages" && <Inbox {...{ archive, toggle, data, save }} />}
      {tab === "diagnostics" && <Diagnostics data={data} ctx={ctx} key={rev} />}
      {tab === "email" && (
        <MailSetup {...{ ctx, data, save, busy }} key={rev} />
      )}
      {["darood", "zikr"].includes(tab) && (
        <>
          <p>
            Each community uses its selected active reading, or the oldest
            available active reading in its category.
          </p>
          {[
            { id: "", active: 1 },
            ...content.filter((r) => r.category === tab),
          ].map((r) => (
            <EditReading key={r.id + rev} r={r} category={tab} save={save} />
          ))}
        </>
      )}
      {tab === "communities" &&
        s.groups.map((g) => (
          <details className="panel" key={g.id + rev}>
            <summary>
              {label(g)} · {g.active ? "Enabled" : "Disabled"} · {fmt(g.total)}{" "}
              recitations
            </summary>
            <form onSubmit={(e) => save("group", { ...values(e), id: g.id })}>
              <Field title="Name" name="name" defaultValue={g.name} required />
              <Field
                title="Daily target"
                name="target"
                type="number"
                min="1"
                defaultValue={g.target}
                required
              />
              <Field
                title="Description"
                name="description"
                type="textarea"
                defaultValue={g.description}
              />
              <label>
                Default reading
                <select name="preferred" defaultValue={g.reading || ""}>
                  <option value="">First active reading</option>
                  {content
                    .filter((r) => r.active && r.category === g.category)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.arabic}
                      </option>
                    ))}
                </select>
              </label>
              <CheckBox
                name="active"
                title="Enabled"
                defaultChecked={!!g.active}
              />
              <button>Save community</button>
              <a href={"/community/" + g.id}>View community and members</a>
            </form>
          </details>
        ))}
      {tab === "leaderboards" && <Board ctx={ctx} select />}
      {["contributions", "audit-logs"].includes(tab) && (
        <LogPanel
          entries={recent}
          title={
            tab === "contributions"
              ? "Recent recitations"
              : "Recent changes and resets"
          }
        />
      )}
      {tab === "challenge-settings" && (
        <section className="panel narrow">
          <h2>Challenge settings</h2>
          <form onSubmit={(e) => save("settings", values(e))}>
            <Field
              title="Time zone"
              list="zones"
              name="zone"
              defaultValue={cfg.zone}
              required
            />
            <datalist id="zones">
              {Intl.supportedValuesOf("timeZone").map((z) => (
                <option key={z}>{z}</option>
              ))}
            </datalist>
            <Field
              title="Daily start"
              name="reset"
              type="time"
              defaultValue={cfg.reset}
              required
            />
            <p className="small">
              Changing the schedule moves the next reset. Future days run for
              exactly 24 hours at the current UTC offset of the chosen zone.
            </p>
            <Field
              title="Consistency window (days)"
              type="number"
              name="window"
              min="1"
              max="365"
              defaultValue={cfg.window}
              required
            />
            <CheckBox
              name="countdown"
              title="Display countdown"
              defaultChecked={!!cfg.countdown}
            />
            <button>Save settings</button>
          </form>
        </section>
      )}
      {tab === "settings" &&
        ["darood", "zikr"].map((category) => (
          <section key={category} className="panel">
            {!!s.groups.find((g) => g.category === category)?.photo && (
              <img
                className="op-preview"
                src={"/api/photo/" + category + "?v=" + rev}
                alt={category + " background"}
              />
            )}
            <h2>
              {category === "darood"
                ? "Madinah · Darood Sharif"
                : "Makkah · Zikr"}
            </h2>
            <p>Upload a JPEG, PNG or WebP up to 1.5 MB for both challenges.</p>
            <form
              onSubmit={(e) => {
                const f = values(e).photo;
                const reader = new FileReader();
                reader.onload = () =>
                  save("photo", { data: reader.result, category });
                reader.readAsDataURL(f as File);
              }}
            >
              <input
                type="file"
                name="photo"
                required
                accept="image/jpeg,image/png,image/webp"
              />
              <button>Save background</button>
            </form>
          </section>
        ))}
    </Panel>
  );
}
