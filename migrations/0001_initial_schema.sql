-- D1 schema for Shift Handover persistence
-- Handovers table stores the full JSON payload plus a few searchable fields

CREATE TABLE IF NOT EXISTS handovers (
  id TEXT PRIMARY KEY,
  date TEXT,
  shift TEXT,
  location TEXT,
  supervisor TEXT,
  incomingSupervisor TEXT,
  payload TEXT NOT NULL,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%S', 'now')),
  updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%S', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_handovers_date ON handovers(date);
CREATE INDEX IF NOT EXISTS idx_handovers_shift ON handovers(shift);
CREATE INDEX IF NOT EXISTS idx_handovers_supervisor ON handovers(supervisor);
