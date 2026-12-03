import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();

const notImplemented = (endpoint) => (_req, _res, next) =>
  next(new AppError(501, 'NOT_IMPLEMENTED', `${endpoint} is not implemented yet.`));

router.post('/login', notImplemented('POST /api/auth/login'));
router.get('/me', requireAuth, notImplemented('GET /api/auth/me'));
router.post('/logout', requireAuth, notImplemented('POST /api/auth/logout'));

export default router;
