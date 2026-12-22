ALTER TABLE users ADD COLUMN hosted_id TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX users_hosted_id ON users(hosted_id) WHERE hosted_id IS NOT NULL;
