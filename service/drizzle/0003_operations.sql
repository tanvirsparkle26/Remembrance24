CREATE TABLE mail_config (
  slot TEXT PRIMARY KEY CHECK(slot IN ('active','pending')),
  provider TEXT NOT NULL, sender TEXT NOT NULL, sealed TEXT NOT NULL,
  proof TEXT, expires INTEGER, updated INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE diagnostics (
 id TEXT PRIMARY KEY, at INTEGER NOT NULL, category TEXT NOT NULL,
 operation TEXT NOT NULL, status INTEGER NOT NULL, detail TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX diagnostics_at ON diagnostics(at DESC);
--> statement-breakpoint
ALTER TABLE messages ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE INDEX links_uid ON links(uid,purpose);
--> statement-breakpoint
CREATE INDEX totals_day_count ON totals(day,count);
