import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { parseWithSchema } from '../middleware/validate.js';
import {
  closeCampaign,
  getExecutiveCampaign,
  getInterviewSetup,
  getPublicCampaign,
  isScheduleConfirmed,
  isValidDateStr,
  isValidTimeSlot,
  publishCampaign,
  saveCampaignDraft,
  updateInterviewSetup,
} from '../services/campaigns.service.js';

const router = Router();

const draftPositionSchema = z.object({
  id: z.string({ invalid_type_error: 'Position ID must be a string.' }).optional(),
  department: z
    .string({ invalid_type_error: 'Department must be a string.' })
    .max(80, 'Department must be at most 80 characters.')
    .optional(),
  title: z
    .string({ invalid_type_error: 'Position title must be a string.' })
    .max(100, 'Position title must be at most 100 characters.')
    .optional(),
  quota: z
    .number({ invalid_type_error: 'Quota must be a number.' })
    .finite('Quota must be a number.')
    .int('Quota must be an integer.')
    .min(0, 'Quota must be at least 0.')
    .optional(),
  description: z
    .string({ invalid_type_error: 'Description must be a string.' })
    .max(500, 'Description must be at most 500 characters.')
    .optional(),
  requirements: z
    .string({ invalid_type_error: 'Requirements must be a string.' })
    .max(500, 'Requirements must be at most 500 characters.')
    .optional(),
});

const draftCampaignSchema = z.object({
  name: z
    .string({ invalid_type_error: 'Campaign name must be a string.' })
    .max(120, 'Campaign name must be at most 120 characters.')
    .optional(),
  clubName: z
    .string({ invalid_type_error: 'Club name must be a string.' })
    .max(120, 'Club name must be at most 120 characters.')
    .optional(),
  description: z
    .string({ invalid_type_error: 'Description must be a string.' })
    .max(1000, 'Description must be at most 1000 characters.')
    .optional(),
  openingDate: z
    .string({ invalid_type_error: 'Opening date must be a string.' })
    .refine((val) => val === '' || isValidDateStr(val), 'Opening date must be YYYY-MM-DD.')
    .optional(),
  closingDate: z
    .string({ invalid_type_error: 'Closing date must be a string.' })
    .refine((val) => val === '' || isValidDateStr(val), 'Closing date must be YYYY-MM-DD.')
    .optional(),
  interviewDate: z
    .string({ invalid_type_error: 'Interview date must be a string.' })
    .refine((val) => val === '' || isValidDateStr(val), 'Interview date must be YYYY-MM-DD.')
    .optional(),
  instructions: z
    .string({ invalid_type_error: 'Instructions must be a string.' })
    .max(1000, 'Instructions must be at most 1000 characters.')
    .optional(),
  positions: z
    .array(draftPositionSchema, { invalid_type_error: 'Positions must be an array.' })
    .optional(),
});

const publishPositionSchema = z.object({
  id: z.string({ invalid_type_error: 'Position ID must be a string.' }).optional(),
  department: z
    .string({
      required_error: 'Department is required (1–80 chars).',
      invalid_type_error: 'Department is required (1–80 chars).',
    })
    .trim()
    .min(1, 'Department is required (1–80 chars).')
    .max(80, 'Department is required (1–80 chars).'),
  title: z
    .string({
      required_error: 'Position title is required (1–100 chars).',
      invalid_type_error: 'Position title is required (1–100 chars).',
    })
    .trim()
    .min(1, 'Position title is required (1–100 chars).')
    .max(100, 'Position title is required (1–100 chars).'),
  quota: z
    .number({
      required_error: 'Vacancies quota must be an integer of at least 1.',
      invalid_type_error: 'Vacancies quota must be an integer of at least 1.',
    })
    .int('Vacancies quota must be an integer of at least 1.')
    .min(1, 'Vacancies quota must be an integer of at least 1.')
    .max(50, 'Vacancies quota must be at most 50.'),
  description: z
    .string({
      required_error: 'Description is required (1–500 chars).',
      invalid_type_error: 'Description is required (1–500 chars).',
    })
    .trim()
    .min(1, 'Description is required (1–500 chars).')
    .max(500, 'Description is required (1–500 chars).'),
  requirements: z
    .string({
      required_error: 'Requirements are required (1–500 chars).',
      invalid_type_error: 'Requirements are required (1–500 chars).',
    })
    .trim()
    .min(1, 'Requirements are required (1–500 chars).')
    .max(500, 'Requirements are required (1–500 chars).'),
});

const publishCampaignSchema = z
  .object({
    name: z
      .string({
        required_error: 'Campaign name is required (1–120 characters).',
        invalid_type_error: 'Campaign name is required (1–120 characters).',
      })
      .trim()
      .min(1, 'Campaign name is required (1–120 characters).')
      .max(120, 'Campaign name is required (1–120 characters).'),
    clubName: z
      .string({
        required_error: 'Club name is required (1–120 characters).',
        invalid_type_error: 'Club name is required (1–120 characters).',
      })
      .trim()
      .min(1, 'Club name is required (1–120 characters).')
      .max(120, 'Club name is required (1–120 characters).'),
    description: z
      .string({
        required_error: 'Campaign description is required.',
        invalid_type_error: 'Campaign description is required.',
      })
      .trim()
      .min(1, 'Campaign description is required.')
      .max(1000, 'Campaign description must be at most 1000 characters.'),
    openingDate: z
      .string({
        required_error: 'Valid opening date (YYYY-MM-DD) is required.',
        invalid_type_error: 'Valid opening date (YYYY-MM-DD) is required.',
      })
      .trim()
      .refine(isValidDateStr, 'Valid opening date (YYYY-MM-DD) is required.'),
    closingDate: z
      .string({
        required_error: 'Valid closing date (YYYY-MM-DD) is required.',
        invalid_type_error: 'Valid closing date (YYYY-MM-DD) is required.',
      })
      .trim()
      .refine(isValidDateStr, 'Valid closing date (YYYY-MM-DD) is required.'),
    interviewDate: z
      .string({
        required_error: 'Valid interview date (YYYY-MM-DD) is required.',
        invalid_type_error: 'Valid interview date (YYYY-MM-DD) is required.',
      })
      .trim()
      .refine(isValidDateStr, 'Valid interview date (YYYY-MM-DD) is required.'),
    instructions: z
      .string({
        required_error: 'Instructions are required (1–1000 characters).',
        invalid_type_error: 'Instructions are required (1–1000 characters).',
      })
      .trim()
      .min(1, 'Instructions are required (1–1000 characters).')
      .max(1000, 'Instructions are required (1–1000 characters).'),
    positions: z
      .array(publishPositionSchema, {
        required_error: 'Add at least one position before publishing.',
        invalid_type_error: 'Add at least one position before publishing.',
      })
      .min(1, 'Add at least one position before publishing.'),
  })
  .superRefine((data, ctx) => {
    const validOpening = isValidDateStr(data.openingDate);
    const validClosing = isValidDateStr(data.closingDate);
    const validInterview = isValidDateStr(data.interviewDate);

    if (validOpening && validClosing && data.closingDate <= data.openingDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['closingDate'],
        message: 'Closing date must be after opening date.',
      });
    }

    if (
      validInterview &&
      ((validClosing && data.interviewDate <= data.closingDate) ||
        (validOpening && data.interviewDate <= data.openingDate))
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['interviewDate'],
        message: 'Interview date must be after closing date.',
      });
    }
  });

const interviewSetupInterviewerSchema = z.object({
  id: z
    .string({
      required_error: 'Unknown interviewer ID.',
      invalid_type_error: 'Unknown interviewer ID.',
    })
    .trim()
    .min(1, 'Unknown interviewer ID.'),
  positionIds: z
    .array(
      z.string({ invalid_type_error: 'Select at least one valid position for each interviewer.' }),
      {
        required_error: 'Select at least one valid position for each interviewer.',
        invalid_type_error: 'Select at least one valid position for each interviewer.',
      }
    )
    .min(1, 'Select at least one valid position for each interviewer.'),
  availableSlots: z
    .array(z.string({ invalid_type_error: 'Provide at least one valid HH:MM-HH:MM slot.' }), {
      required_error: 'Provide at least one valid HH:MM-HH:MM slot.',
      invalid_type_error: 'Provide at least one valid HH:MM-HH:MM slot.',
    })
    .min(1, 'Provide at least one valid HH:MM-HH:MM slot.')
    .refine(
      (slots) => slots.every((slot) => isValidTimeSlot(slot)),
      'Provide at least one valid HH:MM-HH:MM slot.'
    ),
});

const interviewSetupSchema = z.object({
  slotDurationMinutes: z
    .number({
      required_error: 'Slot duration must be 15, 20, or 30 minutes.',
      invalid_type_error: 'Slot duration must be 15, 20, or 30 minutes.',
    })
    .int('Slot duration must be 15, 20, or 30 minutes.')
    .refine(
      (val) => val === 15 || val === 20 || val === 30,
      'Slot duration must be 15, 20, or 30 minutes.'
    ),
  selectedRoomIds: z
    .array(z.string({ invalid_type_error: 'Select at least one interview room.' }), {
      required_error: 'Select at least one interview room.',
      invalid_type_error: 'Select at least one interview room.',
    })
    .min(1, 'Select at least one interview room.'),
  interviewers: z
    .array(interviewSetupInterviewerSchema, {
      required_error: 'Assign at least one interviewer.',
      invalid_type_error: 'Assign at least one interviewer.',
    })
    .min(1, 'Assign at least one interviewer.'),
});

async function requireScheduleNotConfirmed(message) {
  if (await isScheduleConfirmed()) {
    throw new AppError(409, 'SCHEDULE_CONFIRMED', message);
  }
}

router.get('/campaign/public', async (_req, res, next) => {
  try {
    const result = await getPublicCampaign();
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
});

router.get('/campaign', requireAuth, requireRole('executive'), async (_req, res, next) => {
  try {
    const result = await getExecutiveCampaign();
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
});

router.put('/campaign/draft', requireAuth, requireRole('executive'), async (req, res, next) => {
  try {
    await requireScheduleNotConfirmed('Campaign is read-only after schedule confirmation.');
    const payload = parseWithSchema(draftCampaignSchema, req.body ?? {}, 'Invalid draft payload.');
    const result = await saveCampaignDraft(payload);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
});

router.post('/campaign/publish', requireAuth, requireRole('executive'), async (req, res, next) => {
  try {
    await requireScheduleNotConfirmed('Campaign is read-only after schedule confirmation.');
    const payload = parseWithSchema(
      publishCampaignSchema,
      req.body ?? {},
      'Cannot publish campaign due to invalid fields.'
    );
    const result = await publishCampaign(payload);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
});

router.post('/campaign/close', requireAuth, requireRole('executive'), async (_req, res, next) => {
  try {
    await requireScheduleNotConfirmed('Campaign is read-only after schedule confirmation.');
    const result = await closeCampaign();
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
});

router.get('/interview-setup', requireAuth, requireRole('executive'), async (_req, res, next) => {
  try {
    const result = await getInterviewSetup();
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
});

router.put('/interview-setup', requireAuth, requireRole('executive'), async (req, res, next) => {
  try {
    await requireScheduleNotConfirmed('Interview setup is read-only after schedule confirmation.');
    const payload = parseWithSchema(
      interviewSetupSchema,
      req.body ?? {},
      'Invalid interview setup configuration.'
    );
    const result = await updateInterviewSetup(payload);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
});

export default router;
