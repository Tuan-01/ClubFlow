import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { parseWithSchema } from '../middleware/validate.js';
import { cvUploadMiddleware } from '../utils/upload.js';
import { isScheduleConfirmed } from '../services/campaigns.service.js';
import {
  exportApplicationsCsv,
  getApplicationById,
  getApplicationCv,
  listApplicationsForExecutive,
  listMyApplications,
  submitApplication,
  updateApplicationDecision,
  updateApplicationNote,
} from '../services/applications.service.js';

const router = Router();

const updateNoteSchema = z.object({
  internalNote: z
    .string({
      required_error: 'Internal note is required.',
      invalid_type_error: 'Internal note must be a string.',
    })
    .max(1000, 'Internal note must not exceed 1000 characters.'),
});

const updateDecisionSchema = z.object({
  decision: z.enum(['shortlisted', 'rejected'], {
    errorMap: () => ({ message: 'Decision must be "shortlisted" or "rejected".' }),
  }),
});

async function requireScheduleNotConfirmed(message) {
  if (await isScheduleConfirmed()) {
    throw new AppError(409, 'SCHEDULE_CONFIRMED', message);
  }
}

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

router.patch('/:id/note', requireAuth, requireRole('executive'), async (req, res, next) => {
  try {
    await requireScheduleNotConfirmed('Applications are read-only after schedule confirmation.');
    const payload = parseWithSchema(
      updateNoteSchema,
      req.body ?? {},
      'Invalid internal note payload.'
    );
    const result = await updateApplicationNote(req.params.id, payload.internalNote);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/decision', requireAuth, requireRole('executive'), async (req, res, next) => {
  try {
    await requireScheduleNotConfirmed(
      'Screening decisions are locked after schedule confirmation.'
    );
    const payload = parseWithSchema(
      updateDecisionSchema,
      req.body ?? {},
      'Invalid screening decision payload.'
    );
    const result = await updateApplicationDecision(req.params.id, payload.decision);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
});

export default router;
