import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();

const notImplemented = (endpoint) => (_req, _res, next) =>
  next(new AppError(501, 'NOT_IMPLEMENTED', `${endpoint} is not implemented yet.`));

router.get('/interviews/mine', requireAuth, requireRole('interviewer'), notImplemented('GET /api/interviews/mine'));
router.post('/interviews/:id/assessment', requireAuth, requireRole('interviewer'), notImplemented('POST /api/interviews/:id/assessment'));

router.get('/results', requireAuth, requireRole('executive'), notImplemented('GET /api/results'));
router.patch('/results/:applicationId', requireAuth, requireRole('executive'), notImplemented('PATCH /api/results/:applicationId'));
router.post('/results/publish', requireAuth, requireRole('executive'), notImplemented('POST /api/results/publish'));

router.get('/notifications', requireAuth, notImplemented('GET /api/notifications'));
router.patch('/notifications/:id/read', requireAuth, notImplemented('PATCH /api/notifications/:id/read'));

export default router;
