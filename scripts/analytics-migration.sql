BEGIN;
SET LOCAL lock_timeout = '3s';
CREATE TABLE IF NOT EXISTS analytics_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  enabled boolean NOT NULL DEFAULT true,
  retention integer NOT NULL DEFAULT 90 CHECK (retention IN (30, 90, 180, 365)),
  cleanup_at timestamptz
);
INSERT INTO analytics_settings (id) VALUES (true) ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS analytics_views (
  id uuid PRIMARY KEY,
  visitor uuid NOT NULL,
  session_id uuid NOT NULL,
  path text NOT NULL,
  started timestamptz NOT NULL DEFAULT now(),
  seen timestamptz NOT NULL DEFAULT now(),
  revision integer NOT NULL,
  details jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS analytics_started_idx ON analytics_views(started);
CREATE INDEX IF NOT EXISTS analytics_seen_idx ON analytics_views(seen);
CREATE INDEX IF NOT EXISTS analytics_visitor_idx ON analytics_views(visitor, started);
CREATE INDEX IF NOT EXISTS analytics_session_idx ON analytics_views(session_id, started);
COMMIT;
