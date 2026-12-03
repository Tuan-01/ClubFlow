import request from 'supertest';
import app from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { ensureSchema, seedDatabase } from '../src/db/seed.js';

export const api = () => request(app);

export async function resetAndSeed() {
  await seedDatabase();
}

export async function resetEmpty() {
  await ensureSchema();
  await pool.query(`
    TRUNCATE TABLE
      notifications,
      assessments,
      schedule_assignments,
      schedules,
      applications,
      interviewer_profiles,
      interview_setups,
      rooms,
      positions,
      campaigns,
      users
    RESTART IDENTITY CASCADE
  `);
}

export async function closeDb() {
  await pool.end();
}

export async function loginAs(email, password) {
  const res = await api()
    .post('/api/auth/login')
    .send({ email, password });
  return res.body?.token;
}
