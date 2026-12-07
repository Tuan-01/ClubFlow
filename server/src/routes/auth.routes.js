import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { getCurrentUser, loginWithCredentials } from '../services/auth.service.js';

const router = Router();

const loginSchema = z.object({
  email: z
    .string({
      required_error: 'Email is required.',
      invalid_type_error: 'Email is required.',
    })
    .trim()
    .min(1, 'Email is required.'),
  password: z
    .string({
      required_error: 'Password is required.',
      invalid_type_error: 'Password is required.',
    })
    .min(1, 'Password is required.'),
});

router.post(
  '/login',
  validateBody(loginSchema, 'Please provide both email and password.'),
  async (req, res, next) => {
    try {
      const { email, password } = req.body;
      const result = await loginWithCredentials(email, password);
      return res.status(200).json(result);
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await getCurrentUser(req.user.id);
    return res.status(200).json({ user });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', requireAuth, (_req, res) => {
  return res.status(200).json({ ok: true });
});

export default router;
