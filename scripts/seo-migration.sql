BEGIN;
SET LOCAL lock_timeout = '3s';
ALTER TABLE blogs
  ADD COLUMN IF NOT EXISTS seo jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS updated_at timestamptz,
  ADD COLUMN IF NOT EXISTS published_at timestamptz;

ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS seo jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS updated_at timestamptz;
COMMIT;
