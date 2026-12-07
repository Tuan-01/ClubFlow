import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(serverRoot, '.env') });

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-only-auth-secret';
process.env.DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/clubflow';

const JWT_SECRET = process.env.JWT_SECRET.trim();

const { api, resetAndSeed, closeDb } = await import('./helpers.js');

const STUDENT_A = {
  id: 'u-studenta',
  name: 'Nguyễn Minh Anh',
  email: 'studenta@clubflow.test',
  password: 'studenta-demo',
  role: 'applicant',
  studentId: 'S20241001',
};

const EXEC_USER = {
  id: 'u-exec',
  name: 'Lê Minh Khôi',
  email: 'exec@clubflow.test',
  password: 'exec-demo',
  role: 'executive',
  studentId: null,
};

function assertValidJwt(token, expectedUser) {
  assert.equal(typeof token, 'string');
  assert.ok(token.length > 0);

  const decoded = jwt.decode(token, { complete: true });
  assert.ok(decoded && typeof decoded === 'object', 'Token should decode as a JWT');
  assert.equal(decoded.header?.alg, 'HS256');
  assert.equal(typeof decoded.payload?.iat, 'number');
  assert.equal(typeof decoded.payload?.exp, 'number');
  assert.ok(decoded.payload.exp > decoded.payload.iat, 'JWT exp must be after iat');
  assert.ok(
    decoded.payload.exp - decoded.payload.iat <= 24 * 3600,
    'JWT lifetime must be at most 24 hours'
  );

  const verified = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
  assert.equal(verified.sub, expectedUser.id);
  assert.equal(verified.role, expectedUser.role);
  return verified;
}

function assertStandardError(body, expectedCode) {
  assert.ok(body?.error && typeof body.error === 'object', 'Response must use { error } envelope');
  if (expectedCode) {
    assert.equal(body.error.code, expectedCode);
  } else {
    assert.equal(typeof body.error.code, 'string');
    assert.ok(body.error.code.length > 0);
  }
  assert.equal(typeof body.error.message, 'string');
  assert.ok(body.error.message.length > 0);
  assert.ok(
    body.error.fields !== null &&
      typeof body.error.fields === 'object' &&
      !Array.isArray(body.error.fields),
    'error.fields must be an object'
  );
  assert.equal(body.stack, undefined);
}

function assertNoPasswordLeak(body) {
  assert.equal(body?.password, undefined);
  assert.equal(body?.password_hash, undefined);
  assert.equal(body?.passwordHash, undefined);
  if (body?.user && typeof body.user === 'object') {
    assert.equal('password' in body.user, false);
    assert.equal('password_hash' in body.user, false);
    assert.equal('passwordHash' in body.user, false);
  }
}

function buildAlgNoneToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.`;
}

function buildTamperedToken(validToken) {
  const [headerPart, payloadPart, signaturePart] = validToken.split('.');
  const payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
  const tamperedPayload = Buffer.from(JSON.stringify({ ...payload, role: 'executive' })).toString(
    'base64url'
  );
  return `${headerPart}.${tamperedPayload}.${signaturePart}`;
}

describe('01 — Authentication & Security (C2, S1, S2)', () => {
  before(async () => {
    await resetAndSeed();
  });

  after(async () => {
    await closeDb();
  });

  describe('POST /api/auth/login', () => {
    it('logs in studentA with valid credentials and returns HS256 JWT (<=24h) without password fields', async () => {
      const res = await api()
        .post('/api/auth/login')
        .send({ email: STUDENT_A.email, password: STUDENT_A.password });

      assert.equal(res.status, 200);
      assertValidJwt(res.body?.token, STUDENT_A);
      assert.deepEqual(res.body?.user, {
        id: STUDENT_A.id,
        name: STUDENT_A.name,
        email: STUDENT_A.email,
        role: STUDENT_A.role,
        studentId: STUDENT_A.studentId,
      });
      assertNoPasswordLeak(res.body);
    });

    it('logs in exec with valid credentials and returns HS256 JWT (<=24h) and studentId null', async () => {
      const res = await api()
        .post('/api/auth/login')
        .send({ email: EXEC_USER.email, password: EXEC_USER.password });

      assert.equal(res.status, 200);
      assertValidJwt(res.body?.token, EXEC_USER);
      assert.deepEqual(res.body?.user, {
        id: EXEC_USER.id,
        name: EXEC_USER.name,
        email: EXEC_USER.email,
        role: EXEC_USER.role,
        studentId: null,
      });
      assertNoPasswordLeak(res.body);
    });

    it('returns identical 401 INVALID_CREDENTIALS error message and empty fields for wrong password and unknown email', async () => {
      const wrongPasswordRes = await api()
        .post('/api/auth/login')
        .send({ email: STUDENT_A.email, password: 'wrong-password' });

      const unknownEmailRes = await api()
        .post('/api/auth/login')
        .send({ email: 'does-not-exist@clubflow.test', password: 'wrong-password' });

      assert.equal(wrongPasswordRes.status, 401);
      assert.equal(unknownEmailRes.status, 401);

      assertStandardError(wrongPasswordRes.body, 'INVALID_CREDENTIALS');
      assertStandardError(unknownEmailRes.body, 'INVALID_CREDENTIALS');

      assert.deepEqual(wrongPasswordRes.body.error.fields, {});
      assert.deepEqual(unknownEmailRes.body.error.fields, {});
      assert.equal(
        wrongPasswordRes.body.error.message,
        unknownEmailRes.body.error.message,
        'Wrong password and unknown email must return the exact same error message'
      );
      assert.equal(wrongPasswordRes.body.token, undefined);
      assert.equal(unknownEmailRes.body.token, undefined);
    });

    it('returns 400 VALIDATION_ERROR with field errors when email or password is missing or blank', async () => {
      const missingBothRes = await api().post('/api/auth/login').send({});
      assert.equal(missingBothRes.status, 400);
      assertStandardError(missingBothRes.body, 'VALIDATION_ERROR');
      assert.equal(typeof missingBothRes.body.error.fields.email, 'string');
      assert.ok(missingBothRes.body.error.fields.email.length > 0);
      assert.equal(typeof missingBothRes.body.error.fields.password, 'string');
      assert.ok(missingBothRes.body.error.fields.password.length > 0);

      const blankEmailRes = await api()
        .post('/api/auth/login')
        .send({ email: '   ', password: STUDENT_A.password });
      assert.equal(blankEmailRes.status, 400);
      assertStandardError(blankEmailRes.body, 'VALIDATION_ERROR');
      assert.equal(typeof blankEmailRes.body.error.fields.email, 'string');
      assert.ok(blankEmailRes.body.error.fields.email.length > 0);

      const blankPasswordRes = await api()
        .post('/api/auth/login')
        .send({ email: STUDENT_A.email, password: '' });
      assert.equal(blankPasswordRes.status, 400);
      assertStandardError(blankPasswordRes.body, 'VALIDATION_ERROR');
      assert.equal(typeof blankPasswordRes.body.error.fields.password, 'string');
      assert.ok(blankPasswordRes.body.error.fields.password.length > 0);
    });

    it('ignores client-supplied role escalation in login request body', async () => {
      const res = await api().post('/api/auth/login').send({
        email: STUDENT_A.email,
        password: STUDENT_A.password,
        role: 'executive',
      });

      assert.equal(res.status, 200);
      assert.equal(res.body?.user?.role, 'applicant');
      const decoded = assertValidJwt(res.body?.token, STUDENT_A);
      assert.equal(decoded.role, 'applicant');
    });
  });

  describe('GET /api/auth/me & POST /api/auth/logout', () => {
    it('returns authenticated user profile on GET /api/auth/me and { ok: true } on POST /api/auth/logout', async () => {
      const loginRes = await api()
        .post('/api/auth/login')
        .send({ email: STUDENT_A.email, password: STUDENT_A.password });

      assert.equal(loginRes.status, 200);
      const token = loginRes.body?.token;
      assert.equal(typeof token, 'string');

      const meRes = await api().get('/api/auth/me').set('Authorization', `Bearer ${token}`);

      assert.equal(meRes.status, 200);
      assert.deepEqual(meRes.body, {
        user: {
          id: STUDENT_A.id,
          name: STUDENT_A.name,
          email: STUDENT_A.email,
          role: STUDENT_A.role,
          studentId: STUDENT_A.studentId,
        },
      });
      assertNoPasswordLeak(meRes.body);

      const logoutRes = await api()
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${token}`);

      assert.equal(logoutRes.status, 200);
      assert.deepEqual(logoutRes.body, { ok: true });
    });

    it('rejects missing, malformed, wrong-secret, alg:none, expired, and tampered tokens with 401 UNAUTHORIZED', async () => {
      const nowSec = Math.floor(Date.now() / 1000);
      const basePayload = {
        sub: STUDENT_A.id,
        role: STUDENT_A.role,
        email: STUDENT_A.email,
        name: STUDENT_A.name,
        studentId: STUDENT_A.studentId,
      };

      const wrongSecretToken = jwt.sign(basePayload, 'wrong-signing-secret', {
        algorithm: 'HS256',
        expiresIn: '1h',
      });

      const algNoneToken = buildAlgNoneToken({
        ...basePayload,
        iat: nowSec,
        exp: nowSec + 3600,
      });

      const expiredToken = jwt.sign(
        {
          ...basePayload,
          iat: nowSec - 7200,
          exp: nowSec - 3600,
        },
        JWT_SECRET,
        { algorithm: 'HS256' }
      );

      const validSignedToken = jwt.sign(basePayload, JWT_SECRET, {
        algorithm: 'HS256',
        expiresIn: '1h',
      });
      const tamperedToken = buildTamperedToken(validSignedToken);

      const invalidAuthCases = [
        { label: 'missing Authorization header', header: null },
        { label: 'non-Bearer scheme', header: `Basic ${validSignedToken}` },
        { label: 'empty Bearer token', header: 'Bearer ' },
        { label: 'wrong-secret token', header: `Bearer ${wrongSecretToken}` },
        { label: 'alg:none token', header: `Bearer ${algNoneToken}` },
        { label: 'expired token', header: `Bearer ${expiredToken}` },
        { label: 'tampered payload token', header: `Bearer ${tamperedToken}` },
      ];

      for (const testCase of invalidAuthCases) {
        const meReq = api().get('/api/auth/me');
        if (testCase.header !== null) {
          meReq.set('Authorization', testCase.header);
        }
        const meRes = await meReq;
        assert.equal(meRes.status, 401, `GET /api/auth/me should return 401 for ${testCase.label}`);
        assertStandardError(meRes.body, 'UNAUTHORIZED');
        assert.deepEqual(meRes.body.error.fields, {});

        const logoutReq = api().post('/api/auth/logout');
        if (testCase.header !== null) {
          logoutReq.set('Authorization', testCase.header);
        }
        const logoutRes = await logoutReq;
        assert.equal(
          logoutRes.status,
          401,
          `POST /api/auth/logout should return 401 for ${testCase.label}`
        );
        assertStandardError(logoutRes.body, 'UNAUTHORIZED');
        assert.deepEqual(logoutRes.body.error.fields, {});
      }
    });
  });

  describe('Security S1 — Login injection protection', () => {
    it('rejects SQL and NoSQL-style injection payloads without 500 and leaves users table intact', async () => {
      const payloads = [
        { email: "' OR '1'='1", password: "' OR '1'='1" },
        { email: STUDENT_A.email, password: "' OR '1'='1" },
        { email: "'; DROP TABLE users; --", password: 'any-password' },
        { email: STUDENT_A.email, password: "'; DROP TABLE users; --" },
        { email: { $ne: null }, password: { $ne: null } },
        { email: STUDENT_A.email, password: { $ne: null } },
        { email: { $ne: null }, password: STUDENT_A.password },
      ];

      for (const payload of payloads) {
        const res = await api().post('/api/auth/login').send(payload);
        assert.notEqual(
          res.status,
          500,
          `Injection payload must never trigger 500: ${JSON.stringify(payload)}`
        );
        assert.ok(
          res.status === 400 || res.status === 401,
          `Expected 400 or 401 for injection payload, got ${res.status}`
        );
        assert.equal(res.body?.token, undefined);
        assertStandardError(res.body);
      }

      const verifyIntactRes = await api()
        .post('/api/auth/login')
        .send({ email: STUDENT_A.email, password: STUDENT_A.password });

      assert.equal(verifyIntactRes.status, 200);
      assert.equal(typeof verifyIntactRes.body?.token, 'string');
      assert.equal(verifyIntactRes.body?.user?.id, STUDENT_A.id);
    });
  });

  describe('Security S2 — Startup secret enforcement', () => {
    it('fails fast with non-zero exit when JWT_SECRET is empty and works normally when JWT_SECRET is set', async () => {
      const child = spawnSync(process.execPath, ['src/index.js'], {
        cwd: serverRoot,
        env: {
          ...process.env,
          JWT_SECRET: '',
        },
        encoding: 'utf8',
        timeout: 20000,
      });

      assert.equal(child.error, undefined);
      assert.notEqual(
        child.status,
        0,
        'Server must exit non-zero when JWT_SECRET is missing/empty'
      );
      assert.match(child.stderr, /JWT_SECRET/i, 'Startup stderr must report missing JWT_SECRET');

      const loginRes = await api()
        .post('/api/auth/login')
        .send({ email: STUDENT_A.email, password: STUDENT_A.password });

      assert.equal(loginRes.status, 200);
      assert.equal(typeof loginRes.body?.token, 'string');
      assert.equal(loginRes.body?.user?.id, STUDENT_A.id);
    });
  });
});
