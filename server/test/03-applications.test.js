import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(serverRoot, '.env') });

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-only-applications-secret';
process.env.DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/clubflow';
process.env.APP_TODAY = process.env.APP_TODAY || '2026-11-18';

const { api, resetAndSeed, closeDb, loginAs } = await import('./helpers.js');
const { env } = await import('../src/config/env.js');
const { pool } = await import('../src/db/pool.js');
const { SEED_A01_INTERNAL_NOTE } = await import('../src/db/seed.js');

const PDF_MAGIC = Buffer.from('%PDF-', 'ascii');
const MAX_CV_BYTES = 5 * 1024 * 1024;

function buildValidPdf(label = 'ClubFlow Test CV') {
  return Buffer.from(
    `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [] /Count 0 >> endobj\n%% ${label}\n%%EOF\n`,
    'utf8'
  );
}

function buildOversizePdf() {
  const header = Buffer.from('%PDF-1.4\n', 'ascii');
  const buf = Buffer.alloc(MAX_CV_BYTES + 1, 0x20);
  header.copy(buf, 0);
  return buf;
}

function buildWords(count) {
  return Array.from({ length: count }, (_, idx) => `word${idx + 1}`).join(' ');
}

function pdfOrJsonParser(res, callback) {
  const chunks = [];
  res.on('data', (chunk) => chunks.push(chunk));
  res.on('end', () => {
    const buffer = Buffer.concat(chunks);
    const contentType = String(res.headers['content-type'] || '').toLowerCase();
    if (contentType.includes('application/json')) {
      try {
        return callback(null, JSON.parse(buffer.toString('utf8')));
      } catch {
        return callback(null, buffer);
      }
    }
    return callback(null, buffer);
  });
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
    'error.fields must be a plain object'
  );
  assert.equal(body.stack, undefined);
}

function assertNonEmptyFieldError(fields, key) {
  assert.equal(typeof fields?.[key], 'string', `Expected non-empty error.fields["${key}"]`);
  assert.ok(fields[key].length > 0, `Expected non-empty error.fields["${key}"]`);
}

function assertNonEmptyFieldErrorMatching(fields, prefix) {
  const matchingKey = Object.keys(fields || {}).find(
    (k) => k === prefix || k.startsWith(`${prefix}[`) || k.startsWith(`${prefix}.`)
  );
  assert.ok(matchingKey, `Expected error.fields to include a key for "${prefix}"`);
  assert.equal(typeof fields[matchingKey], 'string');
  assert.ok(fields[matchingKey].length > 0);
}

async function listUploadFiles() {
  try {
    const entries = await fs.readdir(env.uploadDir);
    return entries.sort();
  } catch (err) {
    if (err?.code === 'ENOENT') {
      return [];
    }
    throw err;
  }
}

async function countApplicationsInDb() {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM applications');
  return rows[0].count;
}

async function pathExists(targetPath) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function buildApplicationRequest(token, options = {}) {
  const {
    positionId = 'pos-design',
    fullName = 'Nguyễn Minh Anh',
    studentId = 'S20241001',
    email = 'studenta@clubflow.test',
    phone = '0912345678',
    major = 'Business IT',
    yearOfStudy = '2',
    motivationStatement = 'I enjoy designing event visuals and posters for student activities and want to contribute to Creative Arts this semester.',
    availabilitySlots = ['10:20-10:40', '10:40-11:00'],
    cvBuffer = buildValidPdf(),
    cvAttachOptions = { filename: 'cv-studenta.pdf', contentType: 'application/pdf' },
  } = options;

  let req = api()
    .post('/api/applications')
    .set('Authorization', `Bearer ${token}`)
    .field('positionId', positionId)
    .field('fullName', fullName)
    .field('studentId', studentId)
    .field('email', email)
    .field('phone', phone)
    .field('major', major)
    .field('yearOfStudy', String(yearOfStudy))
    .field('motivationStatement', motivationStatement);

  for (const slot of availabilitySlots) {
    req = req.field('availabilitySlots', slot);
  }

  if (cvBuffer !== null) {
    req = req.attach('cv', cvBuffer, cvAttachOptions);
  }

  return req;
}

describe('03 — Applications, R2 Validation & S5 Upload Security (C5, C6, C7, R2, S5)', () => {
  let execToken;
  let studentAToken;

  before(async () => {
    await resetAndSeed();
    execToken = await loginAs('exec@clubflow.test', 'exec-demo');
    studentAToken = await loginAs('studenta@clubflow.test', 'studenta-demo');
    assert.equal(typeof execToken, 'string');
    assert.equal(typeof studentAToken, 'string');
  });

  beforeEach(async () => {
    await resetAndSeed();
  });

  after(async () => {
    await closeDb();
  });

  describe('1. Read & Export (GET /mine, GET /, GET /export, GET /:id, GET /:id/cv)', () => {
    it('GET /api/applications/mine returns only A01 and A02 without internalNote for studentA, and 403 for exec', async () => {
      const studentRes = await api()
        .get('/api/applications/mine')
        .set('Authorization', `Bearer ${studentAToken}`);

      assert.equal(studentRes.status, 200);
      assert.ok(Array.isArray(studentRes.body?.applications));
      const ids = studentRes.body.applications.map((item) => item.id).sort();
      assert.deepEqual(ids, ['A01', 'A02']);

      for (const item of studentRes.body.applications) {
        assert.equal(item.campaignId, 'camp-2026-fall');
        assert.equal(typeof item.positionId, 'string');
        assert.equal(typeof item.positionTitle, 'string');
        assert.equal(typeof item.department, 'string');
        assert.equal(typeof item.submittedAt, 'string');
        assert.equal(item.screeningStatus, 'submitted');
        assert.equal(item.interview, null);
        assert.equal(item.finalResult, 'pending');
        assert.equal(item.resultPublishedAt, null);
        assert.equal(
          'internalNote' in item,
          false,
          'Applicant list must never expose internalNote'
        );
      }
      assert.equal(
        JSON.stringify(studentRes.body).includes(SEED_A01_INTERNAL_NOTE),
        false,
        'Seeded A01 internalNote text must never appear in applicant /mine response'
      );

      const execRes = await api()
        .get('/api/applications/mine')
        .set('Authorization', `Bearer ${execToken}`);
      assert.equal(execRes.status, 403);
      assertStandardError(execRes.body, 'FORBIDDEN');
    });

    it('GET /api/applications and GET /api/applications/export return 200 (with CSV charset) for exec and 403 for studentA', async () => {
      const listRes = await api()
        .get('/api/applications')
        .set('Authorization', `Bearer ${execToken}`);

      assert.equal(listRes.status, 200);
      assert.deepEqual(listRes.body?.statistics, {
        totalApplications: 8,
        uniqueApplicants: 7,
        pendingReview: 3,
        shortlisted: 4,
        rejected: 1,
      });
      assert.deepEqual(listRes.body?.pagination, {
        page: 1,
        pageSize: 10,
        totalItems: 8,
        totalPages: 1,
      });
      assert.ok(Array.isArray(listRes.body?.applications));
      assert.equal(listRes.body.applications.length, 8);

      const appA01 = listRes.body.applications.find((item) => item.id === 'A01');
      assert.ok(appA01, 'Executive list should include seeded application A01');
      assert.equal(appA01.internalNote, SEED_A01_INTERNAL_NOTE);

      const exportRes = await api()
        .get('/api/applications/export?status=all')
        .set('Authorization', `Bearer ${execToken}`);

      assert.equal(exportRes.status, 200);
      assert.match(
        String(exportRes.headers['content-type'] || ''),
        /^text\/csv;\s*charset=utf-8$/i,
        'CSV export must return Content-Type: text/csv; charset=utf-8'
      );
      const csvLines = String(exportRes.text || '')
        .trim()
        .split(/\r?\n/)
        .filter((line) => line.length > 0);
      assert.ok(
        csvLines.length >= 9,
        'CSV export should include header row plus 8 seeded application rows'
      );
      assert.ok(exportRes.text.includes('A01'), 'CSV export should contain A01');
      assert.ok(exportRes.text.includes('A08'), 'CSV export should contain A08');

      const studentListRes = await api()
        .get('/api/applications')
        .set('Authorization', `Bearer ${studentAToken}`);
      assert.equal(studentListRes.status, 403);
      assertStandardError(studentListRes.body, 'FORBIDDEN');

      const studentExportRes = await api()
        .get('/api/applications/export')
        .set('Authorization', `Bearer ${studentAToken}`);
      assert.equal(studentExportRes.status, 403);
      assertStandardError(studentExportRes.body, 'FORBIDDEN');
    });

    it('GET /api/applications/:id and /:id/cv enforce internalNote visibility, stream %PDF- bytes, and return 404 for A99', async () => {
      const execDetailRes = await api()
        .get('/api/applications/A01')
        .set('Authorization', `Bearer ${execToken}`);

      assert.equal(execDetailRes.status, 200);
      assert.equal(execDetailRes.body?.application?.id, 'A01');
      assert.equal(execDetailRes.body?.application?.positionId, 'pos-content');
      assert.equal(execDetailRes.body?.application?.cvUrl, '/api/applications/A01/cv');
      assert.equal(execDetailRes.body?.application?.internalNote, SEED_A01_INTERNAL_NOTE);

      const studentDetailRes = await api()
        .get('/api/applications/A01')
        .set('Authorization', `Bearer ${studentAToken}`);

      assert.equal(studentDetailRes.status, 200);
      assert.equal(studentDetailRes.body?.application?.id, 'A01');
      assert.equal(studentDetailRes.body?.application?.interview, null);
      assert.equal(studentDetailRes.body?.application?.finalResult, 'pending');
      assert.equal(
        'internalNote' in (studentDetailRes.body?.application || {}),
        false,
        'Applicant detail response must omit internalNote'
      );
      assert.equal(
        JSON.stringify(studentDetailRes.body).includes(SEED_A01_INTERNAL_NOTE),
        false,
        'Seeded A01 internalNote text must never appear in applicant detail response'
      );

      const execCvRes = await api()
        .get('/api/applications/A01/cv')
        .set('Authorization', `Bearer ${execToken}`)
        .buffer(true)
        .parse(pdfOrJsonParser);

      assert.equal(execCvRes.status, 200);
      assert.match(String(execCvRes.headers['content-type'] || ''), /^application\/pdf\b/i);
      assert.ok(Buffer.isBuffer(execCvRes.body), 'CV download body should be binary bytes');
      assert.ok(
        execCvRes.body.length >= PDF_MAGIC.length &&
          execCvRes.body.subarray(0, 5).equals(PDF_MAGIC),
        'CV download must start with %PDF- magic bytes'
      );

      const studentCvRes = await api()
        .get('/api/applications/A01/cv')
        .set('Authorization', `Bearer ${studentAToken}`)
        .buffer(true)
        .parse(pdfOrJsonParser);

      assert.equal(studentCvRes.status, 200);
      assert.match(String(studentCvRes.headers['content-type'] || ''), /^application\/pdf\b/i);
      assert.ok(Buffer.isBuffer(studentCvRes.body));
      assert.ok(studentCvRes.body.subarray(0, 5).equals(PDF_MAGIC));

      const missingDetailRes = await api()
        .get('/api/applications/A99')
        .set('Authorization', `Bearer ${execToken}`);
      assert.equal(missingDetailRes.status, 404);
      assertStandardError(missingDetailRes.body, 'NOT_FOUND');

      const missingCvRes = await api()
        .get('/api/applications/A99/cv')
        .set('Authorization', `Bearer ${execToken}`)
        .buffer(true)
        .parse(pdfOrJsonParser);
      assert.equal(missingCvRes.status, 404);
      assertStandardError(missingCvRes.body, 'NOT_FOUND');
    });
  });

  describe('2. Rule R2 — POST /api/applications validation & campaign status', () => {
    it('accepts a valid application for pos-design (PDF %PDF-, <= 300 words, valid slots) with 201 and no internalNote leak', async () => {
      const filesBefore = await listUploadFiles();
      const countBefore = await countApplicationsInDb();
      const pdfBuffer = buildValidPdf('StudentA Design Application');

      const res = await buildApplicationRequest(studentAToken, {
        positionId: 'pos-design',
        motivationStatement:
          'I enjoy designing event visuals and posters for student activities and want to contribute to Creative Arts this semester.',
        availabilitySlots: ['10:20-10:40', '10:40-11:00'],
        cvBuffer: pdfBuffer,
        cvAttachOptions: { filename: 'cv-studenta.pdf', contentType: 'application/pdf' },
      });

      assert.equal(res.status, 201);
      const created = res.body?.application;
      assert.ok(created && typeof created === 'object');
      assert.equal(created.id, 'A09');
      assert.equal(created.campaignId, 'camp-2026-fall');
      assert.equal(created.positionId, 'pos-design');
      assert.equal(created.positionTitle, 'Design & Media Specialist');
      assert.equal(created.department, 'Creative Arts');
      assert.equal(created.fullName, 'Nguyễn Minh Anh');
      assert.equal(created.studentId, 'S20241001');
      assert.equal(created.email, 'studenta@clubflow.test');
      assert.equal(created.wordCount, 19);
      assert.deepEqual(created.availabilitySlots, ['10:20-10:40', '10:40-11:00']);
      assert.equal(created.cvFileSizeBytes, pdfBuffer.length);
      assert.equal(created.cvUrl, '/api/applications/A09/cv');
      assert.equal(created.screeningStatus, 'submitted');
      assert.equal(created.interview, null);
      assert.equal(created.finalResult, 'pending');
      assert.equal(created.resultPublishedAt, null);
      assert.equal(
        'internalNote' in created,
        false,
        'POST /api/applications must not expose internalNote'
      );

      assert.equal(await countApplicationsInDb(), countBefore + 1);
      const filesAfter = await listUploadFiles();
      assert.equal(filesAfter.length, filesBefore.length + 1);
    });

    it('rejects motivationStatement > 300 words and invalid club availability slot with 400 VALIDATION_ERROR without DB/file writes, while accepting valid submission', async () => {
      const filesBefore = await listUploadFiles();
      const countBefore = await countApplicationsInDb();

      // 1. Statement > 300 words (301 words)
      const overWordsRes = await buildApplicationRequest(studentAToken, {
        positionId: 'pos-design',
        motivationStatement: buildWords(301),
        availabilitySlots: ['10:20-10:40'],
      });

      assert.equal(overWordsRes.status, 400);
      assertStandardError(overWordsRes.body, 'VALIDATION_ERROR');
      assertNonEmptyFieldError(overWordsRes.body.error.fields, 'motivationStatement');
      assert.equal(
        await countApplicationsInDb(),
        countBefore,
        'Rejected >300 word application must not be saved to DB'
      );
      assert.deepEqual(
        await listUploadFiles(),
        filesBefore,
        'Rejected >300 word application must not write any file to UPLOAD_DIR'
      );

      // 2. Slot not belonging to the club's interview setup slots
      const invalidSlotRes = await buildApplicationRequest(studentAToken, {
        positionId: 'pos-design',
        motivationStatement: 'Valid statement under three hundred words.',
        availabilitySlots: ['13:00-13:20'],
      });

      assert.equal(invalidSlotRes.status, 400);
      assertStandardError(invalidSlotRes.body, 'VALIDATION_ERROR');
      assertNonEmptyFieldErrorMatching(invalidSlotRes.body.error.fields, 'availabilitySlots');
      assert.equal(
        await countApplicationsInDb(),
        countBefore,
        'Rejected invalid-slot application must not be saved to DB'
      );
      assert.deepEqual(
        await listUploadFiles(),
        filesBefore,
        'Rejected invalid-slot application must not write any file to UPLOAD_DIR'
      );

      // 3. Control request: valid boundary submission (exactly 300 words, valid club slot) succeeds with 201
      const validBoundaryRes = await buildApplicationRequest(studentAToken, {
        positionId: 'pos-design',
        motivationStatement: buildWords(300),
        availabilitySlots: ['10:20-10:40'],
      });

      assert.equal(validBoundaryRes.status, 201);
      assert.equal(validBoundaryRes.body?.application?.wordCount, 300);
      assert.equal('internalNote' in (validBoundaryRes.body?.application || {}), false);
    });

    it('rejects submissions when campaign is closed with 409 CAMPAIGN_CLOSED without DB/file writes, after accepting while open', async () => {
      // Control request while campaign is open -> 201
      const openRes = await buildApplicationRequest(studentAToken, {
        positionId: 'pos-design',
        availabilitySlots: ['10:20-10:40'],
      });
      assert.equal(openRes.status, 201);

      // Close campaign as executive
      const closeRes = await api()
        .post('/api/campaign/close')
        .set('Authorization', `Bearer ${execToken}`)
        .send({});
      assert.equal(closeRes.status, 200);
      assert.equal(closeRes.body?.campaign?.status, 'closed');

      const filesBeforeClosed = await listUploadFiles();
      const countBeforeClosed = await countApplicationsInDb();

      // Attempt submission for another open position after close -> 409 CAMPAIGN_CLOSED
      const closedAttemptRes = await buildApplicationRequest(studentAToken, {
        positionId: 'pos-events',
        availabilitySlots: ['09:00-09:20'],
      });

      assert.equal(closedAttemptRes.status, 409);
      assertStandardError(closedAttemptRes.body, 'CAMPAIGN_CLOSED');
      assert.equal(
        await countApplicationsInDb(),
        countBeforeClosed,
        'Closed-campaign submission must not create a DB record'
      );
      assert.deepEqual(
        await listUploadFiles(),
        filesBeforeClosed,
        'Closed-campaign submission must not create any file in UPLOAD_DIR'
      );
    });
  });

  describe('3. Security S5 — CV Upload Validation & Path Traversal Protection', () => {
    it('rejects a 5 MB + 1 byte PDF with 413/400 standard error envelope and writes no file, while accepting a valid PDF', async () => {
      const filesBefore = await listUploadFiles();
      const countBefore = await countApplicationsInDb();

      const oversizeRes = await buildApplicationRequest(studentAToken, {
        positionId: 'pos-design',
        cvBuffer: buildOversizePdf(),
        cvAttachOptions: { filename: 'oversize-cv.pdf', contentType: 'application/pdf' },
      });

      assert.ok(
        oversizeRes.status === 413 || oversizeRes.status === 400,
        `Expected 413 or 400 for 5 MB + 1 byte CV, got ${oversizeRes.status}`
      );
      assertStandardError(oversizeRes.body, 'VALIDATION_ERROR');
      assertNonEmptyFieldError(oversizeRes.body.error.fields, 'cv');
      assert.equal(
        await countApplicationsInDb(),
        countBefore,
        'Oversize CV must not be saved to DB'
      );
      assert.deepEqual(
        await listUploadFiles(),
        filesBefore,
        'Oversize CV must not be saved to UPLOAD_DIR'
      );

      // Control request: normal PDF succeeds
      const validRes = await buildApplicationRequest(studentAToken, {
        positionId: 'pos-design',
      });
      assert.equal(validRes.status, 201);
    });

    it('rejects an HTML file disguised as cv.pdf (Content-Type: application/pdf) with 400 VALIDATION_ERROR without DB/file writes, while accepting a real PDF', async () => {
      const filesBefore = await listUploadFiles();
      const countBefore = await countApplicationsInDb();
      const fakePdfHtml = Buffer.from(
        '<!doctype html><html><body><script>alert("xss")</script></body></html>',
        'utf8'
      );

      const fakeRes = await buildApplicationRequest(studentAToken, {
        positionId: 'pos-design',
        cvBuffer: fakePdfHtml,
        cvAttachOptions: { filename: 'cv.pdf', contentType: 'application/pdf' },
      });

      assert.equal(fakeRes.status, 400);
      assertStandardError(fakeRes.body, 'VALIDATION_ERROR');
      assertNonEmptyFieldError(fakeRes.body.error.fields, 'cv');
      assert.equal(
        await countApplicationsInDb(),
        countBefore,
        'Fake HTML CV must not be saved to DB'
      );
      assert.deepEqual(
        await listUploadFiles(),
        filesBefore,
        'Fake HTML CV must not be saved to UPLOAD_DIR'
      );

      // Control request: valid PDF succeeds
      const validRes = await buildApplicationRequest(studentAToken, {
        positionId: 'pos-design',
      });
      assert.equal(validRes.status, 201);
    });

    it('stores a valid PDF named ../../index.js under a randomized filename inside UPLOAD_DIR and serves it via /:id/cv as application/pdf', async () => {
      const filesBefore = await listUploadFiles();
      const traversalTarget = path.resolve(env.uploadDir, '../../index.js');
      const traversalTargetExistedBefore = await pathExists(traversalTarget);
      const validPdf = buildValidPdf('Path traversal safety test');

      // Use filepath so multipart form-data preserves "../../index.js" in Content-Disposition filename
      const res = await buildApplicationRequest(studentAToken, {
        positionId: 'pos-design',
        cvBuffer: validPdf,
        cvAttachOptions: { filepath: '../../index.js', contentType: 'application/pdf' },
      });

      assert.equal(res.status, 201);
      const createdId = res.body?.application?.id;
      assert.equal(typeof createdId, 'string');
      assert.ok(createdId.length > 0);

      const filesAfter = await listUploadFiles();
      const addedFiles = filesAfter.filter((name) => !filesBefore.includes(name));
      assert.equal(
        addedFiles.length,
        1,
        'Exactly one uploaded file should be written to UPLOAD_DIR'
      );

      const storedFilename = addedFiles[0];
      assert.notEqual(storedFilename, 'index.js', 'Uploaded file must not reuse attacker filename');
      assert.equal(storedFilename.includes('..'), false);
      assert.equal(storedFilename.includes('/'), false);
      assert.equal(storedFilename.includes('\\'), false);
      assert.match(
        storedFilename,
        /^[0-9a-f-]{16,}\.pdf$/i,
        'Stored filename must be a randomized .pdf key'
      );

      const storedPath = path.resolve(env.uploadDir, storedFilename);
      assert.ok(
        storedPath.startsWith(path.resolve(env.uploadDir) + path.sep),
        'Stored file must reside strictly inside UPLOAD_DIR'
      );
      const diskBytes = await fs.readFile(storedPath);
      assert.ok(diskBytes.equals(validPdf), 'Stored file contents must match uploaded PDF bytes');

      if (!traversalTargetExistedBefore) {
        assert.equal(
          await pathExists(traversalTarget),
          false,
          'Traversal target outside UPLOAD_DIR must never be created'
        );
      }

      const { rows } = await pool.query('SELECT cv_storage_key FROM applications WHERE id = $1', [
        createdId,
      ]);
      assert.equal(rows.length, 1);
      assert.equal(rows[0].cv_storage_key, storedFilename);

      const downloadRes = await api()
        .get(`/api/applications/${createdId}/cv`)
        .set('Authorization', `Bearer ${studentAToken}`)
        .buffer(true)
        .parse(pdfOrJsonParser);

      assert.equal(downloadRes.status, 200);
      assert.match(String(downloadRes.headers['content-type'] || ''), /^application\/pdf\b/i);
      assert.ok(Buffer.isBuffer(downloadRes.body));
      assert.ok(downloadRes.body.subarray(0, 5).equals(PDF_MAGIC));
      assert.ok(downloadRes.body.equals(validPdf));
    });
  });

  describe('4. Rule R3 — Duplicate Position Prevention & Multi-Position Applications', () => {
    it('rejects duplicate submission by studentA for pos-content with 409 DUPLICATE_APPLICATION naming A01 without DB/file writes, and allows applying to pos-design without altering A01 or A02', async () => {
      const filesBefore = await listUploadFiles();
      const countBefore = await countApplicationsInDb();

      const beforeA01Res = await api()
        .get('/api/applications/A01')
        .set('Authorization', `Bearer ${execToken}`);
      const beforeA02Res = await api()
        .get('/api/applications/A02')
        .set('Authorization', `Bearer ${execToken}`);
      assert.equal(beforeA01Res.status, 200);
      assert.equal(beforeA02Res.status, 200);

      // Duplicate submission for pos-content (already applied as A01) -> 409 DUPLICATE_APPLICATION
      const dupRes = await buildApplicationRequest(studentAToken, {
        positionId: 'pos-content',
        motivationStatement: 'Applying again for Content Team Specialist.',
        availabilitySlots: ['09:00-09:20'],
      });

      assert.equal(dupRes.status, 409);
      assertStandardError(dupRes.body, 'DUPLICATE_APPLICATION');
      assertNonEmptyFieldError(dupRes.body.error.fields, 'positionId');
      assert.ok(
        dupRes.body.error.fields.positionId.includes('A01'),
        'error.fields.positionId should reference existing application ID A01'
      );
      assert.equal(
        await countApplicationsInDb(),
        countBefore,
        'Duplicate application must not insert a DB row'
      );
      assert.deepEqual(
        await listUploadFiles(),
        filesBefore,
        'Duplicate application must not write any file to UPLOAD_DIR'
      );

      // Different position (pos-design) in the same campaign -> 201 Created
      const otherPosRes = await buildApplicationRequest(studentAToken, {
        positionId: 'pos-design',
        motivationStatement: 'Applying for Design & Media Specialist in the same campaign.',
        availabilitySlots: ['10:20-10:40'],
      });

      assert.equal(otherPosRes.status, 201);
      assert.equal(otherPosRes.body?.application?.id, 'A09');
      assert.equal(otherPosRes.body?.application?.positionId, 'pos-design');
      assert.equal('internalNote' in (otherPosRes.body?.application || {}), false);

      // Verify A01 and A02 remain completely untouched
      const afterA01Res = await api()
        .get('/api/applications/A01')
        .set('Authorization', `Bearer ${execToken}`);
      const afterA02Res = await api()
        .get('/api/applications/A02')
        .set('Authorization', `Bearer ${execToken}`);
      assert.equal(afterA01Res.status, 200);
      assert.equal(afterA02Res.status, 200);
      assert.deepEqual(afterA01Res.body.application, beforeA01Res.body.application);
      assert.deepEqual(afterA02Res.body.application, beforeA02Res.body.application);

      const mineRes = await api()
        .get('/api/applications/mine')
        .set('Authorization', `Bearer ${studentAToken}`);
      assert.equal(mineRes.status, 200);
      assert.deepEqual(mineRes.body.applications.map((item) => item.id).sort(), [
        'A01',
        'A02',
        'A09',
      ]);
    });
  });

  describe('5. Rule R4 — Independent Screening Decisions & Executive-Only Internal Notes', () => {
    it('updates only A01 screeningStatus (shortlisted then rejected) and statistics without changing A02, while enforcing role/404/400 checks', async () => {
      const shortlistRes = await api()
        .patch('/api/applications/A01/decision')
        .set('Authorization', `Bearer ${execToken}`)
        .send({ decision: 'shortlisted' });

      assert.equal(shortlistRes.status, 200);
      assert.equal(shortlistRes.body?.application?.id, 'A01');
      assert.equal(shortlistRes.body?.application?.screeningStatus, 'shortlisted');
      assert.deepEqual(shortlistRes.body?.statistics, {
        totalApplications: 8,
        uniqueApplicants: 7,
        pendingReview: 2,
        shortlisted: 5,
        rejected: 1,
      });

      const a02AfterShortlist = await api()
        .get('/api/applications/A02')
        .set('Authorization', `Bearer ${execToken}`);
      assert.equal(a02AfterShortlist.status, 200);
      assert.equal(a02AfterShortlist.body?.application?.screeningStatus, 'submitted');

      const rejectRes = await api()
        .patch('/api/applications/A01/decision')
        .set('Authorization', `Bearer ${execToken}`)
        .send({ decision: 'rejected' });

      assert.equal(rejectRes.status, 200);
      assert.equal(rejectRes.body?.application?.id, 'A01');
      assert.equal(rejectRes.body?.application?.screeningStatus, 'rejected');
      assert.deepEqual(rejectRes.body?.statistics, {
        totalApplications: 8,
        uniqueApplicants: 7,
        pendingReview: 2,
        shortlisted: 4,
        rejected: 2,
      });

      const a02AfterReject = await api()
        .get('/api/applications/A02')
        .set('Authorization', `Bearer ${execToken}`);
      assert.equal(a02AfterReject.status, 200);
      assert.equal(a02AfterReject.body?.application?.screeningStatus, 'submitted');

      const studentDecisionRes = await api()
        .patch('/api/applications/A01/decision')
        .set('Authorization', `Bearer ${studentAToken}`)
        .send({ decision: 'shortlisted' });
      assert.equal(studentDecisionRes.status, 403);
      assertStandardError(studentDecisionRes.body, 'FORBIDDEN');

      const missingDecisionRes = await api()
        .patch('/api/applications/A99/decision')
        .set('Authorization', `Bearer ${execToken}`)
        .send({ decision: 'shortlisted' });
      assert.equal(missingDecisionRes.status, 404);
      assertStandardError(missingDecisionRes.body, 'NOT_FOUND');

      const invalidDecisionRes = await api()
        .patch('/api/applications/A01/decision')
        .set('Authorization', `Bearer ${execToken}`)
        .send({ decision: 'invalid_status' });
      assert.equal(invalidDecisionRes.status, 400);
      assertStandardError(invalidDecisionRes.body, 'VALIDATION_ERROR');
      assertNonEmptyFieldError(invalidDecisionRes.body.error.fields, 'decision');
    });

    it('updates internalNote on A01 only, keeps A02 note empty, never leaks note to studentA, and enforces role/404/400 checks', async () => {
      const updatedNote = 'Confidential executive note: verify portfolio links before interview.';

      const noteRes = await api()
        .patch('/api/applications/A01/note')
        .set('Authorization', `Bearer ${execToken}`)
        .send({ internalNote: updatedNote });

      assert.equal(noteRes.status, 200);
      assert.equal(noteRes.body?.application?.id, 'A01');
      assert.equal(noteRes.body?.application?.internalNote, updatedNote);

      const execA01Res = await api()
        .get('/api/applications/A01')
        .set('Authorization', `Bearer ${execToken}`);
      assert.equal(execA01Res.status, 200);
      assert.equal(execA01Res.body?.application?.internalNote, updatedNote);

      const execA02Res = await api()
        .get('/api/applications/A02')
        .set('Authorization', `Bearer ${execToken}`);
      assert.equal(execA02Res.status, 200);
      assert.equal(execA02Res.body?.application?.internalNote, '');

      const studentMineRes = await api()
        .get('/api/applications/mine')
        .set('Authorization', `Bearer ${studentAToken}`);
      assert.equal(studentMineRes.status, 200);
      assert.equal(
        JSON.stringify(studentMineRes.body).includes(updatedNote),
        false,
        'Updated internalNote must never appear in GET /api/applications/mine'
      );
      for (const app of studentMineRes.body.applications) {
        assert.equal('internalNote' in app, false);
      }

      const studentDetailRes = await api()
        .get('/api/applications/A01')
        .set('Authorization', `Bearer ${studentAToken}`);
      assert.equal(studentDetailRes.status, 200);
      assert.equal('internalNote' in (studentDetailRes.body?.application || {}), false);
      assert.equal(
        JSON.stringify(studentDetailRes.body).includes(updatedNote),
        false,
        'Updated internalNote must never appear in GET /api/applications/A01 for studentA'
      );

      const studentNoteRes = await api()
        .patch('/api/applications/A01/note')
        .set('Authorization', `Bearer ${studentAToken}`)
        .send({ internalNote: 'Unauthorized edit' });
      assert.equal(studentNoteRes.status, 403);
      assertStandardError(studentNoteRes.body, 'FORBIDDEN');

      const missingNoteRes = await api()
        .patch('/api/applications/A99/note')
        .set('Authorization', `Bearer ${execToken}`)
        .send({ internalNote: 'Missing app note' });
      assert.equal(missingNoteRes.status, 404);
      assertStandardError(missingNoteRes.body, 'NOT_FOUND');

      const missingFieldNoteRes = await api()
        .patch('/api/applications/A01/note')
        .set('Authorization', `Bearer ${execToken}`)
        .send({});
      assert.equal(missingFieldNoteRes.status, 400);
      assertStandardError(missingFieldNoteRes.body, 'VALIDATION_ERROR');
      assertNonEmptyFieldError(missingFieldNoteRes.body.error.fields, 'internalNote');

      const tooLongNoteRes = await api()
        .patch('/api/applications/A01/note')
        .set('Authorization', `Bearer ${execToken}`)
        .send({ internalNote: 'x'.repeat(1001) });
      assert.equal(tooLongNoteRes.status, 400);
      assertStandardError(tooLongNoteRes.body, 'VALIDATION_ERROR');
      assertNonEmptyFieldError(tooLongNoteRes.body.error.fields, 'internalNote');
    });
  });

  describe('6. Security S1 — Parameterized Filtering, Sorting & Search Injection Protection', () => {
    it('safely handles SQL and NoSQL-style injection payloads on GET /api/applications and /export without 500 or filter bypass, leaving data and login intact', async () => {
      const stringPayloads = ["' OR '1'='1", "'; DROP TABLE users; --", '{"$ne": null}'];
      const filterParams = ['search', 'positionId', 'status'];
      const sortParams = ['sortBy', 'sortOrder'];

      // 1. Filter parameters (search, positionId, status): must never 500 and must never leak rows
      for (const param of filterParams) {
        const queries = [
          ...stringPayloads.map((val) => `${param}=${encodeURIComponent(val)}`),
          `${param}[$ne]=null`,
        ];

        for (const qs of queries) {
          const listRes = await api()
            .get(`/api/applications?${qs}`)
            .set('Authorization', `Bearer ${execToken}`);

          assert.notEqual(listRes.status, 500, `GET /api/applications?${qs} must never return 500`);
          assert.ok(
            listRes.status === 200 || listRes.status === 400,
            `Expected 200 or 400 for /api/applications?${qs}, got ${listRes.status}`
          );
          if (listRes.status === 400) {
            assertStandardError(listRes.body, 'VALIDATION_ERROR');
          } else {
            assert.ok(Array.isArray(listRes.body?.applications));
            assert.equal(
              listRes.body.applications.length,
              0,
              `Injection payload on ${qs} must not bypass filter to leak applications`
            );
          }

          const exportRes = await api()
            .get(`/api/applications/export?${qs}`)
            .set('Authorization', `Bearer ${execToken}`);

          assert.notEqual(
            exportRes.status,
            500,
            `GET /api/applications/export?${qs} must never return 500`
          );
          assert.ok(
            exportRes.status === 200 || exportRes.status === 400,
            `Expected 200 or 400 for /api/applications/export?${qs}, got ${exportRes.status}`
          );
          if (exportRes.status === 400) {
            assertStandardError(exportRes.body, 'VALIDATION_ERROR');
          } else {
            assert.match(
              String(exportRes.headers['content-type'] || ''),
              /^text\/csv;\s*charset=utf-8$/i
            );
            const csvLines = String(exportRes.text || '')
              .trim()
              .split(/\r?\n/)
              .filter((line) => line.length > 0);
            assert.equal(
              csvLines.length,
              1,
              `Injection payload on /export?${qs} must return header only without leaking rows`
            );
          }
        }
      }

      // 2. Sort parameters (sortBy, sortOrder): must never 500 (reject 400 or fall back to safe allowlist)
      for (const param of sortParams) {
        const queries = [
          ...stringPayloads.map((val) => `${param}=${encodeURIComponent(val)}`),
          `${param}[$ne]=null`,
        ];

        for (const qs of queries) {
          const listRes = await api()
            .get(`/api/applications?${qs}`)
            .set('Authorization', `Bearer ${execToken}`);

          assert.notEqual(listRes.status, 500, `GET /api/applications?${qs} must never return 500`);
          assert.ok(
            listRes.status === 200 || listRes.status === 400,
            `Expected 200 or 400 for /api/applications?${qs}, got ${listRes.status}`
          );
          if (listRes.status === 400) {
            assertStandardError(listRes.body, 'VALIDATION_ERROR');
          } else {
            assert.ok(Array.isArray(listRes.body?.applications));
            assert.equal(listRes.body.applications.length, 8);
          }

          const exportRes = await api()
            .get(`/api/applications/export?${qs}`)
            .set('Authorization', `Bearer ${execToken}`);

          assert.notEqual(
            exportRes.status,
            500,
            `GET /api/applications/export?${qs} must never return 500`
          );
          assert.ok(
            exportRes.status === 200 || exportRes.status === 400,
            `Expected 200 or 400 for /api/applications/export?${qs}, got ${exportRes.status}`
          );
          if (exportRes.status === 400) {
            assertStandardError(exportRes.body, 'VALIDATION_ERROR');
          } else {
            assert.match(
              String(exportRes.headers['content-type'] || ''),
              /^text\/csv;\s*charset=utf-8$/i
            );
          }
        }
      }

      // 3. Control requests immediately after: valid filter/sort query and login still succeed (tables intact)
      const validAscRes = await api()
        .get('/api/applications?status=shortlisted&sortBy=applicantName&sortOrder=asc')
        .set('Authorization', `Bearer ${execToken}`);

      assert.equal(validAscRes.status, 200);
      assert.equal(validAscRes.body?.applications?.length, 4);
      const ascIds = validAscRes.body.applications.map((item) => item.id);
      assert.deepEqual([...ascIds].sort(), ['A03', 'A04', 'A05', 'A06']);
      for (const item of validAscRes.body.applications) {
        assert.equal(item.screeningStatus, 'shortlisted');
      }

      const validDescRes = await api()
        .get('/api/applications?status=shortlisted&sortBy=applicantName&sortOrder=desc')
        .set('Authorization', `Bearer ${execToken}`);
      assert.equal(validDescRes.status, 200);
      assert.deepEqual(
        validDescRes.body.applications.map((item) => item.id),
        [...ascIds].reverse()
      );

      const validExportRes = await api()
        .get('/api/applications/export?status=shortlisted&sortBy=applicantName&sortOrder=asc')
        .set('Authorization', `Bearer ${execToken}`);
      assert.equal(validExportRes.status, 200);
      assert.match(
        String(validExportRes.headers['content-type'] || ''),
        /^text\/csv;\s*charset=utf-8$/i
      );
      const exportLines = String(validExportRes.text || '')
        .trim()
        .split(/\r?\n/)
        .filter((line) => line.length > 0);
      assert.equal(
        exportLines.length,
        5,
        'Filtered CSV export should have 1 header + 4 shortlisted rows'
      );
      assert.equal(validExportRes.text.includes('A01'), false);

      const loginCheckRes = await api()
        .post('/api/auth/login')
        .send({ email: 'exec@clubflow.test', password: 'exec-demo' });
      assert.equal(loginCheckRes.status, 200);
      assert.equal(typeof loginCheckRes.body?.token, 'string');
    });
  });
});
