import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  getMyInterviews,
  submitAssessment,
  getResults,
  updateFinalResult,
  publishResults,
  getNotifications,
  markNotificationRead
} from '../services/interviews.service.js';

const router = Router();

const notImplemented = (endpoint) => (_req, _res, next) =>
  next(new AppError(501, 'NOT_IMPLEMENTED', `${endpoint} is not implemented yet.`));

router.get('/interviews/mine', requireAuth, requireRole('interviewer'), async (req, res, next) => {
  try {
    const result = await getMyInterviews(req.user.id);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

router.post(
  '/interviews/:id/assessment',
  requireAuth,
  requireRole('interviewer'),
  async (req, res, next) => {
    try {
      const assessment = await submitAssessment(
        req.params.id,
        req.user.id,
        req.body
      );

      res.status(201).json({ assessment });
    } catch (error) {
      next(error);
    }
  }
);

router.get('/results', requireAuth, requireRole('executive'), async (req, res, next) => {
  try {
    const result = await getResults();
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

router.patch(
  '/results/:applicationId',
  requireAuth,
  requireRole('executive'),
  async (req, res, next) => {
    try {
      const result = await updateFinalResult(
        req.params.applicationId,
        req.body
      );

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/results/publish',
  requireAuth,
  requireRole('executive'),
  async (req, res, next) => {
    try {
      const result = await publishResults();
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/notifications', requireAuth, async (req, res, next) => {
  try {
    const result = await getNotifications(req.user.id);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

router.patch(
  '/notifications/:id/read',
  requireAuth,
  async (req, res, next) => {
    try {
      const result = await markNotificationRead(
        req.params.id,
        req.user.id
      );

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
