import * as urlRepo from '../repositories/url.repository';
import * as clickRepo from '../repositories/click.repository';
import { ApiError } from '../utils/ApiError';
import { AnalyticsResponse } from '../types/analytics.types';

/**
 * Reads are split across two sources deliberately:
 *  - clicksByDay comes from click_rollups_daily (pre-aggregated by the
 *    worker as events arrive) — O(days), not O(clicks).
 *  - the breakdowns (device/browser/os/referrer) and unique-visitor count
 *    query the raw `clicks` table directly with GROUP BY / DISTINCT.
 *    This is fine at moderate scale (the idx_clicks_url_id_clicked_at
 *    index keeps it fast) but would be the next thing to pre-aggregate
 *    into rollup tables if a single link's click volume got very large.
 */
export async function getAnalyticsForUrl(
  urlId: string,
  userId: string,
  days = 30
): Promise<AnalyticsResponse> {
  const url = await urlRepo.findByIdForUser(urlId, userId);
  if (!url) {
    throw ApiError.notFound('Link not found or you do not have permission to view it');
  }

  const [totalClicks, uniqueVisitors, rollups, devices, browsers, operatingSystems, topReferrers] =
    await Promise.all([
      clickRepo.getTotalClicks(urlId),
      clickRepo.getUniqueVisitorCount(urlId),
      clickRepo.getRollupsForUrl(urlId, days),
      clickRepo.getDeviceBreakdown(urlId),
      clickRepo.getBrowserBreakdown(urlId),
      clickRepo.getOsBreakdown(urlId),
      clickRepo.getReferrerBreakdown(urlId),
    ]);

  return {
    urlId,
    shortCode: url.short_code,
    totalClicks,
    uniqueVisitors,
    clicksByDay: rollups.map((r) => ({ day: r.day, clicks: parseInt(r.clicks, 10) })),
    devices,
    browsers,
    operatingSystems,
    topReferrers,
  };
}