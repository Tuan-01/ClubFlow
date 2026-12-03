import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();

const notImplemented = (endpoint) => (_req, _res, next) =>
  next(new AppError(501, 'NOT_IMPLEMENTED', `${endpoint} is not implemented yet.`));

// Static routes must precede parameterized /:id routes.
router.get('/mine', requireAuth, requireRole('applicant'), notImplemented('GET /api/applications/mine'));
router.get('/export', requireAuth, requireRole('executive'), notImplemented('GET /api/applications/export'));

router.post('/', requireAuth, requireRole('applicant'), notImplemented('POST /api/applications'));
router.get('/', requireAuth, requireRole('executive'), notImplemented('GET /api/applications'));

router.get('/:id', requireAuth, requireRole('executive', 'applicant', 'interviewer'), notImplemented('GET /api/applications/:id'));
router.get('/:id/cv', requireAuth, requireRole('executive', 'applicant', 'interviewer'), notImplemented('GET /api/applications/:id/cv'));
router.patch('/:id/note', requireAuth, requireRole('executive'), notImplemented('PATCH /api/applications/:id/note'));
router.patch('/:id/decision', requireAuth, requireRole('executive'), notImplemented('PATCH /api/applications/:id/decision'));

export default router;
