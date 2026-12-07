import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  getSchedule,
  generateSchedule,
  saveSchedule,
  exportSchedule,
  updateAssignment,
  confirmSchedule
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

router.patch('/assignments/:id', async (req, res, next) => {
  try {
    const result = await updateAssignment(req.params.id, req.body);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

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
    const csv = await exportSchedule();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="interview-timetable.csv"');
    res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
});

router.post('/confirm', async (req, res, next) => {
  try {
    const result = await confirmSchedule();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const result = await getSchedule();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;

