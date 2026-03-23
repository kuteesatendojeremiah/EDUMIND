-- ============================================================
-- EduMind AI — Supabase Database Schema  (v2 — complete)
-- Run this in your Supabase SQL editor ONCE to set up all tables
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── Users ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name          TEXT NOT NULL,
  email         TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  avatar_url    TEXT,
  level         TEXT DEFAULT 'Intermediate',
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ── Documents ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS documents (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID REFERENCES users(id) ON DELETE CASCADE,
  file_name   TEXT NOT NULL,
  file_url    TEXT,
  content     TEXT,          -- extracted plain text (first 50k chars)
  curriculum  JSONB,         -- full curriculum object from Claude
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ── Lessons ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS lessons (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  document_id    UUID REFERENCES documents(id) ON DELETE CASCADE,
  user_id        UUID REFERENCES users(id) ON DELETE CASCADE,
  lesson_number  INTEGER NOT NULL,
  title          TEXT NOT NULL,
  duration       INTEGER DEFAULT 25,      -- minutes
  summary        TEXT,
  topics         JSONB DEFAULT '[]',
  key_points     JSONB DEFAULT '[]',
  status         TEXT DEFAULT 'locked',   -- locked | unlocked | completed

  -- Media generation pipeline
  media_status   TEXT DEFAULT 'pending',  -- pending | processing | rendering | ready | script_only | error
  script         JSONB,                   -- { scriptBlocks: [...], totalDuration: N }
  audio_url      TEXT,                    -- ElevenLabs MP3
  video_url      TEXT,                    -- HeyGen final video URL
  video_id       TEXT,                    -- HeyGen job ID (for polling)

  created_at     TIMESTAMPTZ DEFAULT NOW(),
  updated_at     TIMESTAMPTZ DEFAULT NOW()
);

-- ── Progress ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS progress (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID REFERENCES users(id) ON DELETE CASCADE,
  document_id     UUID REFERENCES documents(id) ON DELETE CASCADE,
  lesson_id       UUID REFERENCES lessons(id) ON DELETE CASCADE,
  watched_seconds INTEGER DEFAULT 0,
  completed       BOOLEAN DEFAULT FALSE,
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, lesson_id)
);

-- ── Q&A History ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS qa_history (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID REFERENCES users(id) ON DELETE CASCADE,
  lesson_id   UUID REFERENCES lessons(id) ON DELETE CASCADE,
  question    TEXT NOT NULL,
  answer      TEXT NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ── Test Results ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS test_results (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id      UUID REFERENCES users(id) ON DELETE CASCADE,
  lesson_id    UUID REFERENCES lessons(id) ON DELETE CASCADE,
  score        INTEGER NOT NULL,
  total_points INTEGER NOT NULL,
  answers      JSONB,
  corrections  JSONB,
  passed       BOOLEAN DEFAULT FALSE,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ── Schedules ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS schedules (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID REFERENCES users(id) ON DELETE CASCADE,
  document_id   UUID REFERENCES documents(id) ON DELETE CASCADE,
  schedule_data JSONB NOT NULL,
  updated_at    TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, document_id)
);

-- ── Row Level Security ─────────────────────────────────────
ALTER TABLE users        ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents    ENABLE ROW LEVEL SECURITY;
ALTER TABLE lessons      ENABLE ROW LEVEL SECURITY;
ALTER TABLE progress     ENABLE ROW LEVEL SECURITY;
ALTER TABLE qa_history   ENABLE ROW LEVEL SECURITY;
ALTER TABLE test_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE schedules    ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_own"  ON users        FOR ALL USING (auth.uid() = id);
CREATE POLICY "docs_own"   ON documents    FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "less_own"   ON lessons      FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "prog_own"   ON progress     FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "qa_own"     ON qa_history   FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "test_own"   ON test_results FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "sched_own"  ON schedules    FOR ALL USING (auth.uid() = user_id);
