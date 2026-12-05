import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  getSchedule,
  generateSchedule,
  saveSchedule,
  exportSchedule
} from '../services/scheduling.service.js';

const router = Router();

const notImplemented = (endpoint) => (_req, _res, next) =>
  next(new AppError(501, 'NOT_IMPLEMENTED', `${endpoint} is not implemented yet.`));

router.use(requireAuth, requireRole('executive'));

router.post('/generate', async (req, res, next) => {
  try {
    const result = await generateSchedule(req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});
router.patch('/assignments/:id', notImplemented('PATCH /api/schedule/assignments/:id'));
router.put('/', async (req, res, next) => {
  try {
    const result = await saveSchedule();
    res.json(result);
  } catch (err) {
    next(err);
  }
});
router.get('/export', async (req, res, next) => {
  try {
    const result = await exportSchedule();
    res.json(result);
  } catch (err) {
    next(err);
  }
});
router.post('/confirm', notImplemented('POST /api/schedule/confirm'));

router.get('/', async (req, res, next) => {
  try {
    const result = await getSchedule();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;

