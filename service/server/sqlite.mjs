import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
export function sqlite(file = ":memory:") {
  const db = new DatabaseSync(file);
  db.exec(
    "PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS migrations (id TEXT PRIMARY KEY)",
  );
  for (const f of readdirSync("drizzle")
    .filter((x) => x.endsWith(".sql"))
    .sort()) {
    if (!db.prepare("SELECT * FROM migrations WHERE id=?").get(f)) {
      db.exec("BEGIN");
      db.exec(readFileSync("drizzle/" + f, "utf8"));
      db.prepare("INSERT INTO migrations VALUES (?)").run(f);
      db.exec("COMMIT");
    }
  }
  return {
    db,
    prepare(sql) {
      const statement = db.prepare(sql);
      let args = [];
      return {
        bind(...a) {
          args = a.map((v) =>
            v instanceof ArrayBuffer ? new Uint8Array(v) : v,
          );
          return this;
        },
        first() {
          return statement.get(...args) || null;
        },
        all() {
          return { results: statement.all(...args) };
        },
        run() {
          return statement.run(...args);
        },
      };
    },
    batch(list) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const out = list.map((s) => s.all());
        db.exec("COMMIT");
        return out;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  };
}
