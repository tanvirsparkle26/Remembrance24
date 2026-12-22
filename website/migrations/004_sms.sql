CREATE TABLE IF NOT EXISTS r24_sms (
  account_key text PRIMARY KEY,
  challenge text NOT NULL,
  proof text NOT NULL,
  expires timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  used boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS r24_sms_expiry ON r24_sms(expires);
CREATE TABLE IF NOT EXISTS r24_free_sms (id integer PRIMARY KEY CHECK(id=1), reserved integer NOT NULL DEFAULT 0);
INSERT INTO r24_free_sms(id) VALUES(1) ON CONFLICT DO NOTHING;
