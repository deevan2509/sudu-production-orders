-- Production orders. Applied locally by src/db/migrate.ts and on Cloudflare by
-- `wrangler d1 migrations apply`. Same SQL for both: D1 is SQLite.
CREATE TABLE orders (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  product_name TEXT    NOT NULL CHECK (length(product_name) BETWEEN 1 AND 120),
  quantity     INTEGER NOT NULL CHECK (quantity > 0),
  status       TEXT    NOT NULL DEFAULT 'pending'
                       CHECK (status IN ('pending', 'in_progress', 'completed')),
  due_date     TEXT    NOT NULL,                       -- YYYY-MM-DD
  created_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Keyset pagination: the list is ordered by (due_date, id), with or without a
-- status filter. Each query is served by one of these indexes, never a full scan.
CREATE INDEX idx_orders_due_date_id        ON orders (due_date, id);
CREATE INDEX idx_orders_status_due_date_id ON orders (status, due_date, id);
