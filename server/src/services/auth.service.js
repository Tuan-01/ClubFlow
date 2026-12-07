import bcrypt from 'bcryptjs';
import { pool } from '../db/pool.js';
import { signAuthToken } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

/**
 * Auth data-access & credential verification service (Owner: Tuân - 24127579).
 */
function formatPublicUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    studentId: row.student_id ?? null,
  };
}

export async function findUserByEmail(email) {
  const { rows } = await pool.query(
    'SELECT id, name, email, password_hash, role, student_id FROM users WHERE email = $1',
    [email]
  );
  return rows[0] || null;
}

export async function findUserById(id) {
  const { rows } = await pool.query(
    'SELECT id, name, email, role, student_id FROM users WHERE id = $1',
    [id]
  );
  return rows[0] || null;
}

export async function loginWithCredentials(email, password) {
  const normalizedEmail = email.trim().toLowerCase();
  const row = await findUserByEmail(normalizedEmail);

  if (!row) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const passwordMatches = await bcrypt.compare(password, row.password_hash);
  if (!passwordMatches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const user = formatPublicUser(row);
  const token = signAuthToken(user);

  return { token, user };
}

export async function getCurrentUser(userId) {
  const row = await findUserById(userId);
  if (!row) {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid authentication token.');
  }
  return formatPublicUser(row);
}
