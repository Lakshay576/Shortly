-- =========================================================
-- URL Shortener - Core Schema (UUID primary keys)
-- =========================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto"; -- for gen_random_uuid()

-- ---------------------------------------------------------
-- USERS
-- ---------------------------------------------------------
CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           VARCHAR(255) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    name            VARCHAR(120),
    plan            VARCHAR(20) NOT NULL DEFAULT 'free', -- free | pro | enterprise
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_users_email ON users (email);

-- ---------------------------------------------------------
-- SESSIONS (refresh tokens) - allows logout / token revocation
-- ---------------------------------------------------------
CREATE TABLE sessions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token   VARCHAR(512) NOT NULL UNIQUE,
    user_agent      TEXT,
    ip_address      VARCHAR(64),
    expires_at      TIMESTAMPTZ NOT NULL,
    revoked         BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_sessions_user_id ON sessions (user_id);
CREATE INDEX idx_sessions_refresh_token ON sessions (refresh_token);

-- ---------------------------------------------------------
-- URLS
-- ---------------------------------------------------------
-- id is now UUID (no longer sequential), so short_code can no longer be
-- derived by base62-encoding the id. short_code is generated randomly in
-- the application layer instead (see utils/shortCode.ts) with collision
-- retry on insert, relying on the UNIQUE constraint below as the source
-- of truth for uniqueness.
CREATE TABLE urls (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    short_code      VARCHAR(32) NOT NULL,
    long_url        TEXT NOT NULL,
    user_id         UUID REFERENCES users(id) ON DELETE CASCADE, -- nullable: anonymous links allowed
    custom_alias    BOOLEAN NOT NULL DEFAULT FALSE,
    title           VARCHAR(255),
    domain          VARCHAR(255) NOT NULL DEFAULT 'short.ly',    -- supports custom domains
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    expires_at      TIMESTAMPTZ,                      -- NULL = never expires
    click_limit     INTEGER,                           -- optional max-click cutoff
    click_count     BIGINT NOT NULL DEFAULT 0,          -- denormalized counter for fast reads
    campaign        VARCHAR(120),                       -- marketing campaign tag (UTM-like)
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_long_url_not_empty CHECK (char_length(long_url) > 0)
);

-- Hot path: redirect lookup by (domain, short_code). This is the uniqueness
-- constraint the application relies on when retrying colliding inserts.
CREATE UNIQUE INDEX idx_urls_domain_shortcode ON urls (domain, short_code);
CREATE INDEX idx_urls_user_id ON urls (user_id);
CREATE INDEX idx_urls_expires_at ON urls (expires_at) WHERE expires_at IS NOT NULL;
CREATE INDEX idx_urls_campaign ON urls (campaign) WHERE campaign IS NOT NULL;

-- ---------------------------------------------------------
-- CLICKS / ANALYTICS EVENTS
-- ---------------------------------------------------------
CREATE TABLE clicks (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    url_id          UUID NOT NULL REFERENCES urls(id) ON DELETE CASCADE,
    clicked_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    ip_hash         VARCHAR(64),          -- SHA-256 hash of IP (privacy-safe uniqueness tracking)
    country         VARCHAR(2),
    city            VARCHAR(120),
    device_type     VARCHAR(20),          -- mobile | desktop | tablet | bot
    browser         VARCHAR(60),
    os              VARCHAR(60),
    referrer        TEXT,
    user_agent      TEXT
);

CREATE INDEX idx_clicks_url_id_clicked_at ON clicks (url_id, clicked_at DESC);
CREATE INDEX idx_clicks_clicked_at ON clicks (clicked_at);

-- ---------------------------------------------------------
-- updated_at auto-touch trigger
-- ---------------------------------------------------------
CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

CREATE TRIGGER trg_urls_updated_at BEFORE UPDATE ON urls
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();