import { redis } from '../config/redis';
import * as urlRepo from '../repositories/url.repository';
import { generateShortCode } from '../utils/shortcode';
import { buildShortUrl } from '../utils/urlBuilder';
import { ApiError } from '../utils/ApiError';
import { config } from '../config/env';
import { CreateShortUrlInput, ShortUrlResponse, CachedUrlRecord } from '../types/url.types';
import * as verificationService from './verification.service';
import { enqueueClickEvent } from '../jobs/clickQueue';

const CACHE_TTL_SECONDS = 3600;
const NEGATIVE_CACHE_TTL_SECONDS = 60;
const LOCK_TTL_MS = 3000;
const MAX_GENERATE_RETRIES = 5;

const cacheKey = (domain: string, code: string) => `url:${domain}:${code}`;
const lockKey = (domain: string, code: string) => `lock:${domain}:${code}`;

function withJitter(ttlSeconds: number): number {
  const jitter = Math.floor(ttlSeconds * 0.1 * Math.random());
  return ttlSeconds + jitter;
}

function isValidUrl(str: string): boolean {
  try {
    const parsed = new URL(str);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const CUSTOM_ALIAS_REGEX = /^[a-zA-Z0-9_-]{3,32}$/;

export async function createShortUrl(input: CreateShortUrlInput): Promise<ShortUrlResponse> {
  const { longUrl, userId = null, customAlias = null, title = null, expiresAt = null, campaign = null } = input;
  const domain = input.domain || config.baseDomain;
  const protocol = input.protocol || 'http';

  if (!isValidUrl(longUrl)) {
    throw ApiError.badRequest('Please provide a valid http(s) URL');
  }
  if (customAlias && !CUSTOM_ALIAS_REGEX.test(customAlias)) {
    throw ApiError.badRequest(
      'Custom alias must be 3-32 characters: letters, numbers, hyphens, underscores only'
    );
  }


  const evaluation = await verificationService.evaluateNewLink(longUrl);

  const row = customAlias
    ? await insertWithCode({
        shortCode: customAlias,
        longUrl,
        userId,
        customAlias: true,
        title,
        domain,
        expiresAt,
        campaign,
        destinationDomain: evaluation.destinationDomain,
        trustStatus: evaluation.status,
      })
    : await insertWithGeneratedCode({
        longUrl,
        userId,
        title,
        domain,
        expiresAt,
        campaign,
        destinationDomain: evaluation.destinationDomain,
        trustStatus: evaluation.status,
      });

  // Write-through: populate cache immediately so the very first redirect
  // is already a cache hit instead of forcing a DB read.
  await redis.set(
    cacheKey(domain, row.short_code),
    JSON.stringify({ id: row.id, longUrl: row.long_url, isActive: true, expiresAt: row.expires_at }),
    'EX',
    withJitter(CACHE_TTL_SECONDS)
  );

  return {
    id: row.id,
    shortCode: row.short_code,
    shortUrl: buildShortUrl(protocol, domain, row.short_code),
    longUrl: row.long_url,
    domain: row.domain,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  };
}

async function insertWithCode(params: {
  shortCode: string;
  longUrl: string;
  userId: string | null;
  customAlias: boolean;
  title: string | null;
  domain: string;
  expiresAt: string | null;
  campaign: string | null;
  destinationDomain: string | null;
  trustStatus: string;
}) {
  try {
    return await urlRepo.insertUrl(params);
  } catch (err: unknown) {
    if (isUniqueViolation(err)) {
      throw ApiError.conflict('This custom alias is already taken');
    }
    throw err;
  }
}

async function insertWithGeneratedCode(params: {
  longUrl: string;
  userId: string | null;
  title: string | null;
  domain: string;
  expiresAt: string | null;
  campaign: string | null;
  destinationDomain: string | null;
  trustStatus: string;
}) {
  for (let attempt = 1; attempt <= MAX_GENERATE_RETRIES; attempt++) {
    const shortCode = generateShortCode(config.shortCode.length);
    try {
      return await urlRepo.insertUrl({ ...params, shortCode, customAlias: false });
    } catch (err: unknown) {
      if (isUniqueViolation(err) && attempt < MAX_GENERATE_RETRIES) {
        continue; // extremely unlikely at 62^7 keyspace, but handle it anyway
      }
      throw err;
    }
  }
  throw ApiError.internal('Could not generate a unique short code, please try again');
}

function isUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

/**
 * Resolve a short code to its destination URL for redirecting.
 * Cache-aside with stampede protection + negative caching.
 */
export async function resolveRedirect({
  domain,
  shortCode,
  clickMeta,
}: {
  domain: string;
  shortCode: string;
  clickMeta: Record<string, unknown>;
}): Promise<string> {
  const key = cacheKey(domain, shortCode);
  const cached = await redis.get(key);

  let record: CachedUrlRecord;
  if (cached !== null) {
    if (cached === 'NULL') {
      throw ApiError.notFound('This short link does not exist');
    }
    record = JSON.parse(cached);
  } else {
    record = await fetchAndCacheFromDb(domain, shortCode);
  }

  if (!record.isActive) {
    throw ApiError.gone('This link has been deactivated');
  }
  if (record.expiresAt && new Date(record.expiresAt) < new Date()) {
    throw ApiError.gone('This link has expired');
  }

  // Fire-and-forget analytics — never blocks the redirect response.
  // enqueueClickEvent() only does a fast Redis write (adding the job),
  // not the actual DB write, so this doesn't add real latency here.
  // Errors are swallowed deliberately: analytics failures must never
  // break a redirect for the end user.
  if (record.id) {
    enqueueClickEvent({
      urlId: record.id,
      ip: clickMeta.ip as string | undefined,
      userAgent: clickMeta.userAgent as string | undefined,
      referrer: clickMeta.referrer as string | null | undefined,
      timestamp: new Date().toISOString(),
    }).catch(() => {});
  }

  return record.longUrl;
}

/**
 * Handles cache misses. Uses a short-lived Redis lock so that when a
 * popular link's cache entry expires, only ONE request re-reads from
 * Postgres and repopulates the cache (cache stampede protection).
 */
async function fetchAndCacheFromDb(domain: string, shortCode: string): Promise<CachedUrlRecord> {
  const key = cacheKey(domain, shortCode);
  const lock = lockKey(domain, shortCode);

  const gotLock = await redis.set(lock, '1', 'PX', LOCK_TTL_MS, 'NX');

  if (!gotLock) {
    return dbLookup(domain, shortCode);
  }

  try {
    const dbRow = await urlRepo.findByDomainAndCode(domain, shortCode);

    if (!dbRow) {
      // Negative caching: prevents repeated DB hits for non-existent codes.
      await redis.set(key, 'NULL', 'EX', NEGATIVE_CACHE_TTL_SECONDS);
      throw ApiError.notFound('This short link does not exist');
    }

    const record: CachedUrlRecord = {
      id: dbRow.id,
      longUrl: dbRow.long_url,
      isActive: dbRow.is_active,
      expiresAt: dbRow.expires_at,
    };
    await redis.set(key, JSON.stringify(record), 'EX', withJitter(CACHE_TTL_SECONDS));
    return record;
  } finally {
    await redis.del(lock);
  }
}

async function dbLookup(domain: string, shortCode: string): Promise<CachedUrlRecord> {
  const dbRow = await urlRepo.findByDomainAndCode(domain, shortCode);
  if (!dbRow) {
    throw ApiError.notFound('This short link does not exist');
  }
  return {
    id: dbRow.id,
    longUrl: dbRow.long_url,
    isActive: dbRow.is_active,
    expiresAt: dbRow.expires_at,
  };
}

export async function listUserUrls(userId: string, pagination: { limit?: number; offset?: number }) {
  return urlRepo.listByUser(userId, pagination);
}

export async function getUrlForUser(id: string, userId: string) {
  const url = await urlRepo.findByIdForUser(id, userId);
  if (!url) {
    throw ApiError.notFound('Link not found or you do not have permission to view it');
  }
  return url;
}

/**
 * Updates a link and invalidates its cache entry. We don't bother
 * re-populating the cache with the new value here — the next redirect
 * request will do a normal cache-miss DB read and repopulate it, which
 * is simpler and update frequency is low compared to redirect volume.
 */
export async function updateUrlForUser(
  id: string,
  userId: string,
  updates: { title?: string | null; expiresAt?: string | null; campaign?: string | null; isActive?: boolean }
) {
  const updated = await urlRepo.updateUrl(id, userId, updates);
  if (!updated) {
    throw ApiError.notFound('Link not found or you do not have permission to update it');
  }
  await redis.del(cacheKey(updated.domain, updated.short_code));
  return updated;
}

export async function deleteUrl(id: string, userId: string, domain: string, shortCode: string): Promise<void> {
  const deleted = await urlRepo.deleteUrl(id, userId);
  if (!deleted) {
    throw ApiError.notFound('Link not found or you do not have permission to delete it');
  }
  await redis.del(cacheKey(domain, shortCode));
}