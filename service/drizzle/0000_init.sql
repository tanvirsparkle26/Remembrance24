CREATE TABLE users (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, display TEXT NOT NULL, anon INTEGER NOT NULL DEFAULT 1,
 email TEXT UNIQUE NOT NULL, password TEXT NOT NULL, verified INTEGER NOT NULL DEFAULT 0,
 suspended INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE sessions (
 token TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES users ON DELETE CASCADE, expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX session_user ON sessions(uid);
--> statement-breakpoint
CREATE TABLE links (
 token TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES users ON DELETE CASCADE, purpose TEXT NOT NULL, expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE config (
 id INTEGER PRIMARY KEY, zone TEXT NOT NULL, reset TEXT NOT NULL, window INTEGER NOT NULL,
 anchor INTEGER NOT NULL, base INTEGER NOT NULL, countdown INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE communities (
 id TEXT PRIMARY KEY, category TEXT NOT NULL, name TEXT NOT NULL, target INTEGER NOT NULL,
 description TEXT NOT NULL, active INTEGER NOT NULL, preferred TEXT
);
--> statement-breakpoint
CREATE TABLE content (
 id TEXT PRIMARY KEY, category TEXT NOT NULL, arabic TEXT NOT NULL, latin TEXT NOT NULL,
 english TEXT NOT NULL, bangla TEXT NOT NULL, active INTEGER NOT NULL, deleted INTEGER DEFAULT 0, version INTEGER DEFAULT 1
);
--> statement-breakpoint
CREATE TABLE memberships (
 uid TEXT REFERENCES users ON DELETE CASCADE, cid TEXT REFERENCES communities, since INTEGER NOT NULL,
 active INTEGER NOT NULL, PRIMARY KEY(uid,cid)
);
--> statement-breakpoint
CREATE INDEX community_members ON memberships(cid,active);
--> statement-breakpoint
CREATE TABLE totals (
 uid TEXT REFERENCES users ON DELETE CASCADE, cid TEXT REFERENCES communities, day INTEGER NOT NULL,
 label TEXT NOT NULL, count INTEGER NOT NULL CHECK(count>=0), updated INTEGER NOT NULL, PRIMARY KEY(uid,cid,day)
);
--> statement-breakpoint
CREATE INDEX rankings ON totals(day,cid,count DESC);
--> statement-breakpoint
CREATE INDEX by_user_day ON totals(uid,day);
--> statement-breakpoint
CREATE TABLE events (
 op TEXT PRIMARY KEY, uid TEXT REFERENCES users ON DELETE SET NULL, cid TEXT REFERENCES communities, day INTEGER NOT NULL,
 action TEXT NOT NULL, amount INTEGER NOT NULL, at INTEGER NOT NULL, nonce TEXT NOT NULL, reading TEXT, version INTEGER
);
--> statement-breakpoint
CREATE INDEX event_user ON events(uid,at);
--> statement-breakpoint
CREATE INDEX event_action ON events(action,at DESC);
--> statement-breakpoint
CREATE TABLE audit (actor TEXT, action TEXT, subject TEXT, detail TEXT, at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE throttle (key TEXT PRIMARY KEY, n INTEGER NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE photos (category TEXT PRIMARY KEY, mime TEXT NOT NULL, data BLOB NOT NULL);
--> statement-breakpoint
CREATE TABLE messages (id TEXT PRIMARY KEY, uid TEXT REFERENCES users ON DELETE CASCADE, body TEXT, at INTEGER);
