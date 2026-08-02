-- =========================================================
-- Phase 1.5 - Public Link Verification / Trust Check
-- =========================================================

ALTER TABLE urls ADD COLUMN trust_status VARCHAR(20) NOT NULL DEFAULT 'unverified';
-- trust_status values: trusted | unverified | caution | malicious
ALTER TABLE urls ADD COLUMN destination_domain VARCHAR(255);

CREATE INDEX idx_urls_destination_domain ON urls (destination_domain) WHERE destination_domain IS NOT NULL;

-- ---------------------------------------------------------
-- Community reports — anyone can flag a link, no auth required
-- ---------------------------------------------------------
CREATE TABLE link_reports (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    url_id            UUID NOT NULL REFERENCES urls(id) ON DELETE CASCADE,
    reason            VARCHAR(50) NOT NULL, -- phishing | malware | spam | scam | other
    reporter_ip_hash  VARCHAR(64),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_report_reason CHECK (reason IN ('phishing', 'malware', 'spam', 'scam', 'other'))
);

CREATE INDEX idx_reports_url_id ON link_reports (url_id);

-- ---------------------------------------------------------
-- Domain-level reputation cache — avoids re-scoring the same
-- destination domain on every single link created against it
-- ---------------------------------------------------------
CREATE TABLE domain_reputation (
    domain          VARCHAR(255) PRIMARY KEY,
    is_blocklisted  BOOLEAN NOT NULL DEFAULT FALSE,
    checked_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    source          VARCHAR(50) -- e.g. 'static_blocklist', 'manual', 'heuristic'
);