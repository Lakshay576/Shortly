import { Router } from 'express';
import { body } from 'express-validator';
import * as verificationController from '../controllers/verification.controller';
import { validate } from '../middleware/validate';
import { publicLimiter } from '../middleware/rateLimiter';

const router = Router();

router.get('/:code', publicLimiter, verificationController.verifyLink);

router.post(
  '/:code/report',
  publicLimiter,
  [
    body('reason')
      .isIn(['phishing', 'malware', 'spam', 'scam', 'other'])
      .withMessage('reason must be one of: phishing, malware, spam, scam, other'),
  ],
  validate,
  verificationController.reportLink
);

export default router;