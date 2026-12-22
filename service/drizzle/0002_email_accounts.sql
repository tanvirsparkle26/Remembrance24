ALTER TABLE users ADD COLUMN direct_login INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE users ADD COLUMN recovery_hash TEXT;
