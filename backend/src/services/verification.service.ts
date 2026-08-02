import * as verificationRepo from '../repositories/verification.repository';
import * as urlRepo from '../repositories/url.repository';
import { ApiError } from '../utils/ApiError';
import { TrustEvaluation, TrustStatus, VerifyLinkResponse, ReportReason } from '../types/verification.types';

/**
 * Starter static blocklist for the demo. In a real deployment this would
 * be replaced/augmented by a call to an external reputation API (e.g.
 * Google Safe Browsing) — the domain_reputation table already exists as
 * a cache layer in front of exactly that kind of external lookup, so
 * swapping in a real API later doesn't require a schema change.
 */
const STATIC_BLOCKLIST = new Set(['malicious-example.test', 'phishing-example.test']);

const REPORT_THRESHOLD_CAUTION = 3;
const REPORT_THRESHOLD_MALICIOUS = 10;

/**
 * Evaluates a destination URL/domain at link-creation time. Returns the
 * initial trust_status to store on the row plus the human-readable
 * reasons behind it.
 */
export async function evaluateNewLink(longUrl: string): Promise<TrustEvaluation & { destinationDomain: string | null }> {
  let destinationDomain: string | null = null;
  const reasons: string[] = [];

  try {
    destinationDomain = new URL(longUrl).hostname;
  } catch {
    // longUrl was already validated upstream in url.service.ts, but be
    // defensive here anyway.
    return { status: 'unverified', reasons: ['Could not parse destination domain'], destinationDomain: null };
  }

  const isHttps = longUrl.startsWith('https://');
  if (isHttps) reasons.push('HTTPS enabled');

  if (STATIC_BLOCKLIST.has(destinationDomain)) {
    await verificationRepo.upsertDomainReputation({
      domain: destinationDomain,
      isBlocklisted: true,
      source: 'static_blocklist',
    });
    return { status: 'malicious', reasons: ['Destination domain is on a known blocklist'], destinationDomain };
  }

  const cachedReputation = await verificationRepo.getDomainReputation(destinationDomain);
  if (cachedReputation?.is_blocklisted) {
    return {
      status: 'malicious',
      reasons: [`Destination domain flagged by ${cachedReputation.source || 'reputation check'}`],
      destinationDomain,
    };
  }

  const status: TrustStatus = isHttps ? 'trusted' : 'unverified';
  if (!isHttps) reasons.push('Uses HTTP, not HTTPS');

  return { status, reasons, destinationDomain };
}

/**
 * Public lookup — returns trust info for a short link without requiring
 * authentication. Used by the public "verify a link" tab.
 */
export async function verifyLink(domain: string, shortCode: string): Promise<VerifyLinkResponse> {
  const row = await urlRepo.findByDomainAndCode(domain, shortCode);
  if (!row) {
    throw ApiError.notFound('This short link does not exist');
  }

  const reportCount = await verificationRepo.countReportsForUrl(row.id);
  const reasons: string[] = [];

  if (row.long_url.startsWith('https://')) reasons.push('HTTPS enabled');
  else reasons.push('Uses HTTP, not HTTPS');

  if (reportCount === 0) reasons.push('No community reports');
  else reasons.push(`${reportCount} community report${reportCount === 1 ? '' : 's'}`);

  if (!row.is_active) reasons.push('Link has been deactivated by its owner');

  return {
    shortUrl: `https://${row.domain}/${row.short_code}`,
    destination: row.long_url,
    destinationDomain: row.destination_domain,
    createdAt: row.created_at,
    trustStatus: row.trust_status,
    reasons,
    reportCount,
  };
}

/**
 * Records a community report and re-evaluates trust status if the report
 * count crosses a threshold. No auth required — rate-limited at the route
 * level instead (see middleware/rateLimiter.ts publicLimiter).
 */
export async function reportLink(
  domain: string,
  shortCode: string,
  reason: ReportReason,
  reporterIpHash?: string
): Promise<{ reportCount: number; trustStatus: TrustStatus }> {
  const row = await urlRepo.findByDomainAndCode(domain, shortCode);
  if (!row) {
    throw ApiError.notFound('This short link does not exist');
  }

  await verificationRepo.createReport({ urlId: row.id, reason, reporterIpHash });
  const reportCount = await verificationRepo.countReportsForUrl(row.id);

  let newStatus: TrustStatus | null = null;
  if (reportCount >= REPORT_THRESHOLD_MALICIOUS) {
    newStatus = 'malicious';
  } else if (reportCount >= REPORT_THRESHOLD_CAUTION && row.trust_status === 'trusted') {
    newStatus = 'caution';
  } else if (reportCount >= REPORT_THRESHOLD_CAUTION && row.trust_status === 'unverified') {
    newStatus = 'caution';
  }

  if (newStatus && newStatus !== row.trust_status) {
    await verificationRepo.updateTrustStatus(row.id, newStatus);
  }

  return { reportCount, trustStatus: newStatus || row.trust_status };
}