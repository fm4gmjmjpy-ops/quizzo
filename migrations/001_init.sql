-- QUIZZO basisschema
-- Alle toegang loopt via de QUIZZO-server. Row Level Security staat aan zonder policies,
-- zodat de tabellen NIET via een publieke Data API (zoals Supabase PostgREST met de anon key)
-- benaderbaar zijn. De server verbindt als database-eigenaar en omzeilt RLS daardoor niet nodig.

CREATE TABLE IF NOT EXISTS hosts (
  id            uuid PRIMARY KEY,
  email         text NOT NULL UNIQUE,
  name          text NOT NULL,
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS media (
  id          uuid PRIMARY KEY,
  host_id     uuid REFERENCES hosts(id) ON DELETE CASCADE,
  session_id  uuid,
  kind        text NOT NULL CHECK (kind IN ('image','audio','video')),
  mime        text NOT NULL,
  filename    text NOT NULL,
  size_bytes  integer NOT NULL,
  data        bytea NOT NULL,
  temporary   boolean NOT NULL DEFAULT false,
  expires_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS media_host_idx ON media(host_id);
CREATE INDEX IF NOT EXISTS media_expiry_idx ON media(expires_at) WHERE temporary;

CREATE TABLE IF NOT EXISTS quizzes (
  id          uuid PRIMARY KEY,
  host_id     uuid NOT NULL REFERENCES hosts(id) ON DELETE CASCADE,
  title       text NOT NULL,
  description text NOT NULL DEFAULT '',
  settings    jsonb NOT NULL DEFAULT '{}'::jsonb,
  status      text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','ready')),
  is_demo     boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS quizzes_host_idx ON quizzes(host_id);

CREATE TABLE IF NOT EXISTS rounds (
  id          text PRIMARY KEY,
  quiz_id     uuid NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  position    integer NOT NULL,
  title       text NOT NULL,
  description text NOT NULL DEFAULT '',
  settings    jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS rounds_quiz_idx ON rounds(quiz_id, position);

-- Publieke vraaggegevens (content) en geheime gegevens (solution: correcte antwoorden,
-- varianten, notities) staan in gescheiden kolommen. Alleen de server combineert ze.
CREATE TABLE IF NOT EXISTS questions (
  id          text PRIMARY KEY,
  round_id    text NOT NULL REFERENCES rounds(id) ON DELETE CASCADE,
  position    integer NOT NULL,
  type        text NOT NULL,
  content     jsonb NOT NULL,
  solution    jsonb NOT NULL DEFAULT '{}'::jsonb,
  host_notes  text NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS questions_round_idx ON questions(round_id, position);

CREATE TABLE IF NOT EXISTS sessions (
  id           uuid PRIMARY KEY,
  quiz_id      uuid REFERENCES quizzes(id) ON DELETE SET NULL,
  host_id      uuid NOT NULL REFERENCES hosts(id) ON DELETE CASCADE,
  code         char(6) NOT NULL,
  display_key  text NOT NULL,
  title        text NOT NULL,
  is_test      boolean NOT NULL DEFAULT false,
  snapshot     jsonb NOT NULL,          -- vaste kopie van de quizinhoud bij de start
  state        jsonb NOT NULL,          -- actuele centrale spelstatus
  status       text NOT NULL DEFAULT 'live' CHECK (status IN ('live','finished','archived')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  finished_at  timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS sessions_live_code_idx ON sessions(code) WHERE status = 'live';
CREATE INDEX IF NOT EXISTS sessions_host_idx ON sessions(host_id, created_at DESC);

CREATE TABLE IF NOT EXISTS teams (
  id             uuid PRIMARY KEY,
  session_id     uuid NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  name           text NOT NULL,
  avatar         text NOT NULL,
  token_hash     text NOT NULL,
  recovery_code  text NOT NULL,
  photo_media_id uuid REFERENCES media(id) ON DELETE SET NULL,
  joker_round_id text,
  removed        boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now(),
  last_seen_at   timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS teams_unique_name_idx ON teams(session_id, lower(name)) WHERE NOT removed;
CREATE INDEX IF NOT EXISTS teams_session_idx ON teams(session_id);

-- Apparaten (deelnemers) die aan een team gekoppeld zijn
CREATE TABLE IF NOT EXISTS participants (
  id          uuid PRIMARY KEY,
  team_id     uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  user_agent  text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

-- Eén rij per team per vraag per poging: dubbele inzendingen en dubbele punten zijn uitgesloten.
CREATE TABLE IF NOT EXISTS answers (
  id            uuid PRIMARY KEY,
  session_id    uuid NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  team_id       uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  question_id   text NOT NULL,
  attempt       integer NOT NULL DEFAULT 1,
  payload       jsonb NOT NULL,
  submitted_at  timestamptz NOT NULL DEFAULT now(),
  response_ms   integer,
  auto_result   text NOT NULL CHECK (auto_result IN ('correct','incorrect','review','partial','none')),
  auto_score    numeric NOT NULL DEFAULT 0,
  manual_result text CHECK (manual_result IN ('correct','incorrect','partial')),
  manual_score  numeric,
  funny         boolean NOT NULL DEFAULT false,
  UNIQUE (session_id, team_id, question_id, attempt)
);
CREATE INDEX IF NOT EXISTS answers_session_q_idx ON answers(session_id, question_id);

-- Geschiedenis van (handmatige) beoordelingen
CREATE TABLE IF NOT EXISTS judgements (
  id          bigserial PRIMARY KEY,
  answer_id   uuid NOT NULL REFERENCES answers(id) ON DELETE CASCADE,
  session_id  uuid NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  prev_result text,
  new_result  text,
  new_score   numeric,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Handmatige scorecorrecties met reden
CREATE TABLE IF NOT EXISTS score_adjustments (
  id          uuid PRIMARY KEY,
  session_id  uuid NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  team_id     uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  round_id    text,
  points      numeric NOT NULL,
  reason      text NOT NULL,
  revoked     boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS adj_session_idx ON score_adjustments(session_id);

-- Logboek van spelacties (voor herstel en audit)
CREATE TABLE IF NOT EXISTS session_events (
  id          bigserial PRIMARY KEY,
  session_id  uuid NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  kind        text NOT NULL,
  data        jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS events_session_idx ON session_events(session_id, id);

-- Ronde- en eindresultaten (vastgelegd bij tussenstanden en het einde)
CREATE TABLE IF NOT EXISTS results (
  id          bigserial PRIMARY KEY,
  session_id  uuid NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  scope       text NOT NULL,          -- 'round:<id>' of 'final'
  data        jsonb NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, scope)
);

ALTER TABLE hosts ENABLE ROW LEVEL SECURITY;
ALTER TABLE media ENABLE ROW LEVEL SECURITY;
ALTER TABLE quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE judgements ENABLE ROW LEVEL SECURITY;
ALTER TABLE score_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE results ENABLE ROW LEVEL SECURITY;

-- Extra afscherming op Supabase: haal rechten van de publieke API-rollen weg (alleen als die rollen bestaan).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon';
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated';
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated';
  END IF;
END $$;
