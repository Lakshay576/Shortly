import { Router } from 'express';
import { body } from 'express-validator';
import * as urlController from '../controllers/url.controller';
import * as analyticsController from '../controllers/analytics.controller';
import * as qrcodeController from '../controllers/qrcode.controller';
import { validate } from '../middleware/validate';
import { requireAuth, optionalAuth } from '../middleware/auth';
import { generalLimiter } from '../middleware/rateLimiter';

const router = Router();

router.post(
  '/',
  generalLimiter,
  optionalAuth, // anonymous shortening allowed; user_id is nullable
  [
    body('longUrl').isURL({ require_protocol: true }).withMessage('A valid URL is required'),
    body('customAlias').optional().isLength({ min: 3, max: 32 }),
    body('title').optional().trim().isLength({ max: 255 }),
    body('expiresAt').optional().isISO8601().withMessage('expiresAt must be an ISO8601 date'),
    body('campaign').optional().trim().isLength({ max: 120 }),
  ],
  validate,
  urlController.createShortUrl
);

router.get('/mine', requireAuth, urlController.listMyUrls);

router.get('/:id', requireAuth, urlController.getUrl);

router.patch(
  '/:id',
  requireAuth,
  [
    body('title').optional({ nullable: true }).trim().isLength({ max: 255 }),
    body('expiresAt').optional({ nullable: true }).isISO8601().withMessage('expiresAt must be an ISO8601 date'),
    body('campaign').optional({ nullable: true }).trim().isLength({ max: 120 }),
    body('isActive').optional().isBoolean(),
  ],
  validate,
  urlController.updateUrl
);

router.delete('/:id', requireAuth, urlController.deleteUrl);

router.get('/:id/analytics', requireAuth, analyticsController.getAnalytics);

// QR codes are intentionally NOT behind requireAuth — see qrcode.service.ts
// comment: a QR code for a link is exactly as "public" as the short link
// itself already is.
router.get('/:id/qrcode', qrcodeController.getQrCode);

export default router;