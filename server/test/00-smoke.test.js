import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-only-smoke-secret';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/clubflow';

const { api, closeDb } = await import('./helpers.js');

describe('Server architecture smoke checks', () => {
  after(async () => {
    await closeDb();
  });

  it('GET /api/health responds 200 ok', async () => {
    const res = await api().get('/api/health');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ok: true });
  });

  it('Malformed JSON returns 400 in standard error shape without stack trace', async () => {
    const res = await api()
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    assert.equal(res.status, 400);
    assert.equal(res.body?.error?.code, 'VALIDATION_ERROR');
    assert.equal(typeof res.body?.error?.message, 'string');
    assert.deepEqual(res.body?.error?.fields, {});
    assert.equal(res.body?.stack, undefined);
  });

  it('Unknown Origin header does not receive wildcard or reflected CORS header', async () => {
    const res = await api()
      .get('/api/health')
      .set('Origin', 'http://attacker.example');
    assert.equal(res.status, 200);
    assert.notEqual(res.headers['access-control-allow-origin'], '*');
    assert.notEqual(res.headers['access-control-allow-origin'], 'http://attacker.example');
  });
});
