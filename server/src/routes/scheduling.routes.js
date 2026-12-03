import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();

const notImplemented = (endpoint) => (_req, _res, next) =>
  next(new AppError(501, 'NOT_IMPLEMENTED', `${endpoint} is not implemented yet.`));

router.use(requireAuth, requireRole('executive'));

router.get('/', notImplemented('GET /api/schedule'));
router.post('/generate', notImplemented('POST /api/schedule/generate'));
router.patch('/assignments/:id', notImplemented('PATCH /api/schedule/assignments/:id'));
router.put('/', notImplemented('PUT /api/schedule'));
router.get('/export', notImplemented('GET /api/schedule/export'));
router.post('/confirm', notImplemented('POST /api/schedule/confirm'));

export default router;
