-- =========================================================
-- Phase 2 - Async Analytics: daily rollups
-- =========================================================

-- Pre-aggregated daily click counts per link. The worker upserts into
-- this on every processed click event. Dashboards read from here
-- instead of scanning/aggregating the raw `clicks` table, which is
-- what keeps analytics queries fast even at millions of rows in `clicks`.
CREATE TABLE click_rollups_daily (
    url_id      UUID NOT NULL REFERENCES urls(id) ON DELETE CASCADE,
    day         DATE NOT NULL,
    clicks      BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (url_id, day)
);

CREATE INDEX idx_rollups_url_day ON click_rollups_daily (url_id, day DESC);