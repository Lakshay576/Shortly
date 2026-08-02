import { Router } from 'express';
import * as urlController from '../controllers/url.controller';

const router = Router();

// No auth, no heavy validation middleware here on purpose — every
// millisecond on this path matters. Input sanity is checked cheaply
// inline in the service rather than via express-validator.
router.get('/:code', urlController.redirect);

export default router;