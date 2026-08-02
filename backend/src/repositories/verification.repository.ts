import { query } from '../config/db';
import { ReportReason } from '../types/verification.types';

export async function createReport({
  urlId,
  reason,
  reporterIpHash,
}: {
  urlId: string;
  reason: ReportReason;
  reporterIpHash?: string;
}): Promise<void> {
  await query(
    `INSERT INTO link_reports (url_id, reason, reporter_ip_hash) VALUES ($1, $2, $3)`,
    [urlId, reason, reporterIpHash ?? null]
  );
}

export async function countReportsForUrl(urlId: string): Promise<number> {
  const { rows } = await query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM link_reports WHERE url_id = $1`,
    [urlId]
  );
  return parseInt(rows[0].count, 10);
}

export async function getDomainReputation(
  domain: string
): Promise<{ domain: string; is_blocklisted: boolean; source: string | null } | null> {
  const { rows } = await query<{ domain: string; is_blocklisted: boolean; source: string | null }>(
    `SELECT domain, is_blocklisted, source FROM domain_reputation WHERE domain = $1`,
    [domain]
  );
  return rows[0] || null;
}

export async function upsertDomainReputation({
  domain,
  isBlocklisted,
  source,
}: {
  domain: string;
  isBlocklisted: boolean;
  source: string;
}): Promise<void> {
  await query(
    `INSERT INTO domain_reputation (domain, is_blocklisted, source, checked_at)
     VALUES ($1, $2, $3, now())
     ON CONFLICT (domain) DO UPDATE SET
       is_blocklisted = EXCLUDED.is_blocklisted,
       source = EXCLUDED.source,
       checked_at = now()`,
    [domain, isBlocklisted, source]
  );
}

export async function updateTrustStatus(urlId: string, status: string): Promise<void> {
  await query(`UPDATE urls SET trust_status = $2 WHERE id = $1`, [urlId, status]);
}