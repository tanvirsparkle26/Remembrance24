CREATE TABLE IF NOT EXISTS relay_identity (
 id integer PRIMARY KEY DEFAULT 1 CHECK (id=1),
 material text NOT NULL DEFAULT (gen_random_uuid()::text || gen_random_uuid()::text)
)
