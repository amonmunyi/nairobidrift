-- NairobiDrift initial relational model.
-- Missing statistics are represented by absent stat_values rows, never by zero.

CREATE TYPE player_profile_kind AS ENUM ('owner', 'registered', 'guest');
CREATE TYPE match_status AS ENUM ('draft', 'processing', 'needs_review', 'verified', 'voided');
CREATE TYPE match_result AS ENUM ('win', 'draw', 'loss');
CREATE TYPE match_period AS ENUM ('halftime', 'fulltime', 'manual');
CREATE TYPE verification_status AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  email_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE player_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  owner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  gamer_tag TEXT NOT NULL,
  normalized_gamer_tag TEXT NOT NULL,
  profile_kind player_profile_kind NOT NULL DEFAULT 'guest',
  avatar_url TEXT,
  is_primary_owner BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (owner_user_id, normalized_gamer_tag),
  CHECK ((profile_kind = 'owner' AND is_primary_owner) OR NOT is_primary_owner)
);

CREATE UNIQUE INDEX one_primary_profile_per_owner
  ON player_profiles(owner_user_id) WHERE is_primary_owner = TRUE;

CREATE TABLE game_editions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  release_year INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE seasons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  game_edition_id UUID NOT NULL REFERENCES game_editions(id),
  name TEXT NOT NULL,
  starts_on DATE,
  ends_on DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (game_edition_id, name),
  CHECK (ends_on IS NULL OR starts_on IS NULL OR ends_on >= starts_on)
);

CREATE TABLE matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES users(id),
  game_edition_id UUID NOT NULL REFERENCES game_editions(id),
  season_id UUID REFERENCES seasons(id),
  played_at TIMESTAMPTZ NOT NULL,
  status match_status NOT NULL DEFAULT 'draft',
  is_ranked BOOLEAN NOT NULL DEFAULT FALSE,
  home_score SMALLINT,
  away_score SMALLINT,
  duration_minutes SMALLINT,
  game_mode TEXT,
  source_timezone TEXT,
  client_match_id UUID,
  current_revision INTEGER NOT NULL DEFAULT 1,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (owner_user_id, client_match_id),
  CHECK (home_score IS NULL OR home_score >= 0),
  CHECK (away_score IS NULL OR away_score >= 0),
  CHECK (duration_minutes IS NULL OR duration_minutes > 0)
);

CREATE TABLE match_sides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  side TEXT NOT NULL CHECK (side IN ('home', 'away')),
  player_profile_id UUID NOT NULL REFERENCES player_profiles(id),
  formation TEXT,
  tactics JSONB NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (match_id, side),
  UNIQUE (match_id, player_profile_id)
);

CREATE UNIQUE INDEX one_owner_side_per_match
  ON match_sides(match_id, player_profile_id);

CREATE TABLE match_screenshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  storage_key TEXT NOT NULL,
  original_filename TEXT,
  mime_type TEXT NOT NULL,
  byte_size BIGINT NOT NULL CHECK (byte_size > 0),
  sha256 TEXT,
  period match_period NOT NULL DEFAULT 'fulltime',
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  uploaded_by UUID NOT NULL REFERENCES users(id)
);

CREATE TABLE stat_metric_definitions (
  key TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  unit TEXT,
  is_cumulative BOOLEAN NOT NULL DEFAULT FALSE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE stat_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  match_side_id UUID NOT NULL REFERENCES match_sides(id) ON DELETE CASCADE,
  screenshot_id UUID REFERENCES match_screenshots(id),
  period match_period NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ocr_engine TEXT,
  raw_ocr JSONB,
  UNIQUE (match_id, match_side_id, period, revision)
);

CREATE TABLE stat_values (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_id UUID NOT NULL REFERENCES stat_snapshots(id) ON DELETE CASCADE,
  metric_key TEXT NOT NULL REFERENCES stat_metric_definitions(key),
  numeric_value NUMERIC(12, 3),
  text_value TEXT,
  confidence NUMERIC(4, 3),
  was_manually_corrected BOOLEAN NOT NULL DEFAULT FALSE,
  corrected_at TIMESTAMPTZ,
  CHECK (numeric_value IS NOT NULL OR text_value IS NOT NULL),
  CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
  UNIQUE (snapshot_id, metric_key)
);

CREATE TABLE match_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL,
  status verification_status NOT NULL DEFAULT 'pending',
  reviewed_by UUID REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  review_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (match_id, revision)
);

CREATE TABLE match_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL,
  changed_by UUID NOT NULL REFERENCES users(id),
  change_reason TEXT,
  snapshot JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (match_id, revision)
);

CREATE TABLE rating_configurations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES users(id),
  game_edition_id UUID NOT NULL REFERENCES game_editions(id),
  starting_rating NUMERIC(8, 2) NOT NULL DEFAULT 1000,
  k_factor NUMERIC(6, 2) NOT NULL DEFAULT 32,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (owner_user_id, game_edition_id),
  CHECK (k_factor > 0)
);

CREATE TABLE player_ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES users(id),
  player_profile_id UUID NOT NULL REFERENCES player_profiles(id),
  game_edition_id UUID NOT NULL REFERENCES game_editions(id),
  rating NUMERIC(8, 2) NOT NULL DEFAULT 1000,
  matches_rated INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (owner_user_id, player_profile_id, game_edition_id),
  CHECK (matches_rated >= 0)
);

CREATE TABLE rating_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES users(id),
  match_id UUID NOT NULL REFERENCES matches(id),
  player_profile_id UUID NOT NULL REFERENCES player_profiles(id),
  game_edition_id UUID NOT NULL REFERENCES game_editions(id),
  rating_before NUMERIC(8, 2) NOT NULL,
  rating_after NUMERIC(8, 2) NOT NULL,
  rating_delta NUMERIC(8, 2) NOT NULL,
  expected_score NUMERIC(8, 6) NOT NULL,
  actual_score NUMERIC(3, 2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (match_id, player_profile_id),
  CHECK (actual_score >= 0 AND actual_score <= 1)
);

CREATE INDEX matches_owner_played_at_idx ON matches(owner_user_id, played_at DESC);
CREATE INDEX matches_owner_status_idx ON matches(owner_user_id, status);
CREATE INDEX match_sides_profile_idx ON match_sides(player_profile_id);
CREATE INDEX stat_snapshots_match_period_idx ON stat_snapshots(match_id, period);
CREATE INDEX rating_events_owner_created_idx ON rating_events(owner_user_id, created_at DESC);

INSERT INTO stat_metric_definitions (key, label, unit, is_cumulative, display_order) VALUES
  ('possession', 'Possession', '%', FALSE, 10),
  ('shots', 'Shots', 'count', TRUE, 20),
  ('shots_on_target', 'Shots on target', 'count', TRUE, 30),
  ('expected_goals', 'Expected goals', 'xG', FALSE, 40),
  ('passes', 'Passes', 'count', TRUE, 50),
  ('passes_completed', 'Passes completed', 'count', TRUE, 60),
  ('pass_accuracy', 'Pass accuracy', '%', FALSE, 70),
  ('tackles', 'Tackles', 'count', TRUE, 80),
  ('interceptions', 'Interceptions', 'count', TRUE, 90),
  ('saves', 'Saves', 'count', TRUE, 100),
  ('corners', 'Corners', 'count', TRUE, 110),
  ('fouls', 'Fouls', 'count', TRUE, 120),
  ('offsides', 'Offsides', 'count', TRUE, 130),
  ('yellow_cards', 'Yellow cards', 'count', TRUE, 140),
  ('red_cards', 'Red cards', 'count', TRUE, 150),
  ('clearances', 'Clearances', 'count', TRUE, 160);
