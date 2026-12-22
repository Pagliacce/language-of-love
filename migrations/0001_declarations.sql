-- Uma linha por declaração. O código de edição nunca é guardado, só o hash.
CREATE TABLE IF NOT EXISTS declarations (
  id           TEXT PRIMARY KEY,
  slug         TEXT NOT NULL UNIQUE,
  config       TEXT NOT NULL CHECK (json_valid(config)),
  code_hash    TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);
