import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();

const notImplemented = (endpoint) => (_req, _res, next) =>
  next(new AppError(501, 'NOT_IMPLEMENTED', `${endpoint} is not implemented yet.`));

router.get('/campaign/public', notImplemented('GET /api/campaign/public'));
router.get('/campaign', requireAuth, requireRole('executive'), notImplemented('GET /api/campaign'));
router.put('/campaign/draft', requireAuth, requireRole('executive'), notImplemented('PUT /api/campaign/draft'));
router.post('/campaign/publish', requireAuth, requireRole('executive'), notImplemented('POST /api/campaign/publish'));
router.post('/campaign/close', requireAuth, requireRole('executive'), notImplemented('POST /api/campaign/close'));
router.get('/interview-setup', requireAuth, requireRole('executive'), notImplemented('GET /api/interview-setup'));
router.put('/interview-setup', requireAuth, requireRole('executive'), notImplemented('PUT /api/interview-setup'));

export default router;
