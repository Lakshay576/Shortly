import { query } from '../config/db';

export interface InsertClickParams {
  urlId: string;
  ipHash?: string | null;
  country?: string | null;
  city?: string | null;
  deviceType?: string | null;
  browser?: string | null;
  os?: string | null;
  referrer?: string | null;
  userAgent?: string | null;
}

export async function insertClick(params: InsertClickParams): Promise<void> {
  const { urlId, ipHash, country, city, deviceType, browser, os, referrer, userAgent } = params;
  await query(
    `INSERT INTO clicks (url_id, ip_hash, country, city, device_type, browser, os, referrer, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      urlId,
      ipHash ?? null,
      country ?? null,
      city ?? null,
      deviceType ?? null,
      browser ?? null,
      os ?? null,
      referrer ?? null,
      userAgent ?? null,
    ]
  );
}

/**
 * Upserts today's rollup row for a link. Called once per processed click
 * by the worker — keeps the pre-aggregated table current without the
 * dashboard ever needing to scan/aggregate the raw `clicks` table.
 */
export async function incrementDailyRollup(urlId: string, day: string): Promise<void> {
  await query(
    `INSERT INTO click_rollups_daily (url_id, day, clicks)
     VALUES ($1, $2, 1)
     ON CONFLICT (url_id, day) DO UPDATE SET clicks = click_rollups_daily.clicks + 1`,
    [urlId, day]
  );
}

export async function getRollupsForUrl(
  urlId: string,
  days = 30
): Promise<{ day: string; clicks: string }[]> {
  const { rows } = await query<{ day: string; clicks: string }>(
    `SELECT day::text, clicks::text FROM click_rollups_daily
     WHERE url_id = $1 AND day >= (CURRENT_DATE - $2::int)
     ORDER BY day ASC`,
    [urlId, days]
  );
  return rows;
}

export async function getTotalClicks(urlId: string): Promise<number> {
  const { rows } = await query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM clicks WHERE url_id = $1`,
    [urlId]
  );
  return parseInt(rows[0].count, 10);
}

export async function getUniqueVisitorCount(urlId: string): Promise<number> {
  const { rows } = await query<{ count: string }>(
    `SELECT COUNT(DISTINCT ip_hash)::text AS count FROM clicks WHERE url_id = $1 AND ip_hash IS NOT NULL`,
    [urlId]
  );
  return parseInt(rows[0].count, 10);
}

/**
 * Generic "group by column, count, top N" helper — used for device,
 * browser, and referrer breakdowns, which all share the same shape.
 */
async function groupByColumn(
  urlId: string,
  column: 'device_type' | 'browser' | 'os' | 'referrer',
  limit = 10
): Promise<{ label: string; count: number }[]> {
  const { rows } = await query<{ label: string | null; count: string }>(
    `SELECT ${column} AS label, COUNT(*)::text AS count
     FROM clicks
     WHERE url_id = $1 AND ${column} IS NOT NULL
     GROUP BY ${column}
     ORDER BY COUNT(*) DESC
     LIMIT $2`,
    [urlId, limit]
  );
  return rows.map((r) => ({ label: r.label || 'unknown', count: parseInt(r.count, 10) }));
}

export const getDeviceBreakdown = (urlId: string) => groupByColumn(urlId, 'device_type');
export const getBrowserBreakdown = (urlId: string) => groupByColumn(urlId, 'browser');
export const getOsBreakdown = (urlId: string) => groupByColumn(urlId, 'os');
export const getReferrerBreakdown = (urlId: string) => groupByColumn(urlId, 'referrer');