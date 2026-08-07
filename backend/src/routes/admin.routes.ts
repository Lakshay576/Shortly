import { Router } from 'express';
import { body } from 'express-validator';
import * as adminController from '../controllers/admin.controller';
import { requireAuth, requireAdmin } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

// Every route below requires a valid session AND a fresh DB check that
// the user's role is 'super_admin' — see middleware/auth.ts for why the
// admin check is DB-fresh rather than trusting a JWT claim.
router.use(requireAuth, requireAdmin);

// --- Platform stats & insights ---
router.get('/stats', adminController.getStats);
router.get('/stats/growth', adminController.getGrowth);
router.get('/stats/top-links', adminController.getTopLinks);

// --- User management ---
router.get('/users', adminController.listUsers);
router.patch(
  '/users/:id',
  [
    body('plan').optional().isIn(['free', 'pro', 'enterprise']),
    body('role').optional().isIn(['user', 'super_admin']),
    body('isActive').optional().isBoolean(),
  ],
  validate,
  adminController.updateUser
);

// --- Link moderation (across ALL users) ---
router.get('/links', adminController.listLinks);
router.delete('/links/:id', adminController.deleteLink);
router.patch(
  '/links/:id/active',
  [body('isActive').isBoolean().withMessage('isActive must be true or false')],
  validate,
  adminController.setLinkActive
);
router.patch(
  '/links/:id/trust-status',
  [body('status').isIn(['trusted', 'unverified', 'caution', 'malicious'])],
  validate,
  adminController.setLinkTrustStatus
);

// --- Community-reported links (moderation queue) ---
router.get('/reports', adminController.listReportedLinks);

export default router;