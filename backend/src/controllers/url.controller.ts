import { Request, Response } from 'express';
import * as urlService from '../services/url.services';
import { buildShortUrl } from '../utils/urlBuilder';
import { asyncHandler } from '../utils/asyncHandler';
import { config } from '../config/env';

export const createShortUrl = asyncHandler(async (req: Request, res: Response) => {
  const { longUrl, customAlias, title, expiresAt, campaign, domain } = req.body;
  const userId = req.user ? req.user.userId : null;

  const result = await urlService.createShortUrl({
    longUrl,
    userId,
    customAlias,
    title,
    expiresAt,
    campaign,
    // If the client didn't specify a domain, default to the Host header
    // the request actually came in on. Deliberately req.get('host') here,
    // NOT req.hostname — Express's req.hostname strips the port entirely
    // ("localhost" instead of "localhost:4000"), which silently breaks
    // local dev links (they'd point at port 80, where nothing listens).
    // req.get('host') preserves whatever the browser actually sent.
    domain: domain || req.get('host'),
    // req.protocol respects X-Forwarded-Proto when 'trust proxy' is set
    // (see app.ts), so this is correctly "https" in production behind
    // Nginx/a load balancer, and "http" in local dev — no NODE_ENV
    // branching needed anywhere.
    protocol: req.protocol,
  });

  res.status(201).json({ success: true, data: result });
});

/**
 * The hot-path redirect handler. Kept intentionally lean — all caching
 * and stampede-protection logic lives in the service layer.
 */
export const redirect = asyncHandler(async (req: Request, res: Response) => {
  const code = req.params.code as string;
  // Must match the SAME source used at creation time (req.get('host'),
  // not req.hostname) or every redirect would miss on the port and 404.
  const domain = req.get('host') || config.baseDomain;

  const longUrl = await urlService.resolveRedirect({
    domain,
    shortCode: code,
    clickMeta: {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
      referrer: req.headers['referer'] || req.headers['referrer'] || null,
    },
  });

  res.redirect(302, longUrl);
});

export const listMyUrls = asyncHandler(async (req: Request, res: Response) => {
  const { limit, offset } = req.query;
  const urls = await urlService.listUserUrls(req.user!.userId, {
    limit: limit ? parseInt(limit as string, 10) : 20,
    offset: offset ? parseInt(offset as string, 10) : 0,
  });
  // Attach the fully-built shortUrl to each row so the frontend never has
  // to guess the protocol/domain itself — same buildShortUrl() used at
  // creation time, just driven by this request's protocol instead.
  const withShortUrl = urls.map((u) => ({ ...u, shortUrl: buildShortUrl(req.protocol, u.domain, u.short_code) }));
  res.status(200).json({ success: true, data: withShortUrl });
});

export const getUrl = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const url = await urlService.getUrlForUser(id, req.user!.userId);
  res.status(200).json({
    success: true,
    data: { ...url, shortUrl: buildShortUrl(req.protocol, url.domain, url.short_code) },
  });
});

export const updateUrl = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const { title, expiresAt, campaign, isActive } = req.body;
  const updated = await urlService.updateUrlForUser(id, req.user!.userId, {
    title,
    expiresAt,
    campaign,
    isActive,
  });
  res.status(200).json({
    success: true,
    data: { ...updated, shortUrl: buildShortUrl(req.protocol, updated.domain, updated.short_code) },
  });
});

export const deleteUrl = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const { domain, shortCode } = req.body;
  await urlService.deleteUrl(id, req.user!.userId, domain, shortCode);
  res.status(200).json({ success: true, data: { message: 'Link deleted' } });
});