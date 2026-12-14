ALTER TABLE messages
  ADD COLUMN IF NOT EXISTS folder text NOT NULL DEFAULT 'Inbox',
  ADD COLUMN IF NOT EXISTS starred boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS lead_stage text NOT NULL DEFAULT 'New lead';

CREATE INDEX IF NOT EXISTS messages_folder_created_idx ON messages(folder, created_at DESC);
CREATE TABLE IF NOT EXISTS message_replies (
  id uuid PRIMARY KEY,
  message_id uuid NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  body text NOT NULL,
  status text NOT NULL DEFAULT 'sending',
  provider_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS message_replies_thread_idx ON message_replies(message_id, created_at);
