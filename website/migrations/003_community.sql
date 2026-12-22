CREATE TABLE IF NOT EXISTS mosque_cache (city text PRIMARY KEY, places jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS mobile_limit (key text PRIMARY KEY, until_at timestamptz NOT NULL, hits int NOT NULL);
CREATE TABLE IF NOT EXISTS authors (id text PRIMARY KEY, label text NOT NULL);
CREATE TABLE IF NOT EXISTS posts (id serial PRIMARY KEY, author text NOT NULL REFERENCES authors ON DELETE CASCADE, topic text NOT NULL, body text NOT NULL, created timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS comments (id serial PRIMARY KEY, post int NOT NULL REFERENCES posts ON DELETE CASCADE, author text NOT NULL REFERENCES authors ON DELETE CASCADE, body text NOT NULL, created timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS reactions (post int REFERENCES posts ON DELETE CASCADE, author text REFERENCES authors ON DELETE CASCADE, kind text NOT NULL, PRIMARY KEY(post,author));
CREATE TABLE IF NOT EXISTS follows (author text REFERENCES authors ON DELETE CASCADE, target text REFERENCES authors ON DELETE CASCADE, PRIMARY KEY(author,target));
CREATE INDEX IF NOT EXISTS post_author_idx ON posts(author,id DESC);
CREATE INDEX IF NOT EXISTS comment_idx ON comments(post,id);