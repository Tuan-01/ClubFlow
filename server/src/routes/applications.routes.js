import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { cvUploadMiddleware } from '../utils/upload.js';
import {
  exportApplicationsCsv,
  getApplicationById,
  getApplicationCv,
  listApplicationsForExecutive,
  listMyApplications,
  submitApplication
} from '../services/applications.service.js';

const router = Router();

const notImplemented = (endpoint) => (_req, _res, next) =>
  next(new AppError(501, 'NOT_IMPLEMENTED', `${endpoint} is not implemented yet.`));

// Static routes must precede parameterized /:id routes.
router.get('/mine', requireAuth, requireRole('applicant'), async (req, res, next) => {
  try {
    const result = await listMyApplications(req.user);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
});

router.get('/export', requireAuth, requireRole('executive'), async (req, res, next) => {
  try {
    const csv = await exportApplicationsCsv(req.query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="applications.csv"');
    return res.status(200).send(csv);
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/',
  requireAuth,
  requireRole('applicant'),
  cvUploadMiddleware,
  async (req, res, next) => {
    try {
      const result = await submitApplication(req.user, req.body, req.file);
      return res.status(201).json(result);
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/', requireAuth, requireRole('executive'), async (req, res, next) => {
  try {
    const result = await listApplicationsForExecutive(req.query);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
});

router.get(
  '/:id',
  requireAuth,
  requireRole('executive', 'applicant', 'interviewer'),
  async (req, res, next) => {
    try {
      const result = await getApplicationById(req.params.id, req.user);
      return res.status(200).json(result);
    } catch (err) {
      return next(err);
    }
  }
);

router.get(
  '/:id/cv',
  requireAuth,
  requireRole('executive', 'applicant', 'interviewer'),
  async (req, res, next) => {
    try {
      const { buffer, fileName } = await getApplicationCv(req.params.id, req.user);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.status(200).send(buffer);
    } catch (err) {
      return next(err);
    }
  }
);

router.patch(
  '/:id/note',
  requireAuth,
  requireRole('executive'),
  notImplemented('PATCH /api/applications/:id/note')
);

router.patch(
  '/:id/decision',
  requireAuth,
  requireRole('executive'),
  notImplemented('PATCH /api/applications/:id/decision')
);

export default router;
