import { pool } from '../db/pool.js';

/**
 * Auth data-access & credential verification service (Owner: Tuân - 24127579).
 */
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
