import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(serverRoot, '.env') });

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-only-campaigns-secret';
process.env.DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/clubflow';
process.env.APP_TODAY = process.env.APP_TODAY || '2026-11-18';

const { api, resetAndSeed, resetEmpty, closeDb, loginAs } = await import('./helpers.js');
const { pool } = await import('../src/db/pool.js');

const SEED_POSITIONS = [
  {
    id: 'pos-content',
    department: 'Media & Communications',
    title: 'Content Team Specialist',
    quota: 3,
    description: 'Write engaging social media posts, press copy, and campaign narratives.',
    requirements: 'Strong copywriting skills and familiarity with student communication channels.',
  },
  {
    id: 'pos-comms',
    department: 'Media & Communications',
    title: 'Communications Coordinator',
    quota: 2,
    description: 'Coordinate external outreach, partner messaging, and event PR.',
    requirements: 'Clear verbal communication and stakeholder coordination skills.',
  },
  {
    id: 'pos-design',
    department: 'Creative Arts',
    title: 'Design & Media Specialist',
    quota: 2,
    description: 'Produce event posters, stage visuals, and digital flyers.',
    requirements: 'Proficiency in Figma or Adobe Creative Suite and basic visual design portfolio.',
  },
  {
    id: 'pos-events',
    department: 'Logistics & Planning',
    title: 'Event Operations Coordinator',
    quota: 5,
    description: 'Support on-ground logistics, venue booking coordination, and stage management.',
    requirements: 'Teamwork, problem-solving under pressure, and event coordination experience.',
  },
];

function buildValidCampaignPayload(overrides = {}) {
  return {
    name: 'SAB Recruitment 2026',
    clubName: 'Student Activities Board (SAB)',
    description:
      'Join our student community to organize campus events, build multimedia campaigns, and support student life.',
    openingDate: '2026-11-10',
    closingDate: '2026-11-30',
    interviewDate: '2026-12-07',
    instructions:
      'Submit one application per position with a PDF CV (max 5 MB), a motivation statement (max 300 words), and your interview slot availability.',
    positions: SEED_POSITIONS.map((p) => ({ ...p })),
    ...overrides,
  };
}

function buildValidInterviewSetupPayload(overrides = {}) {
  return {
    slotDurationMinutes: 20,
    selectedRoomIds: ['room-a', 'room-b', 'room-c'],
    interviewers: [
      {
        id: 'u-int-content',
        positionIds: ['pos-content', 'pos-design'],
        availableSlots: [
          '09:00-09:20',
          '09:20-09:40',
          '09:40-10:00',
          '10:00-10:20',
          '10:20-10:40',
          '10:40-11:00',
          '11:00-11:20',
        ],
      },
      {
        id: 'u-int-comms',
        positionIds: ['pos-comms', 'pos-events'],
        availableSlots: [
          '09:00-09:20',
          '09:20-09:40',
          '09:40-10:00',
          '10:00-10:20',
          '10:20-10:40',
          '10:40-11:00',
        ],
      },
      {
        id: 'u-int-ops',
        positionIds: ['pos-events'],
        availableSlots: ['09:00-09:20', '09:20-09:40', '09:40-10:00', '10:00-10:20', '10:20-10:40'],
      },
    ],
    ...overrides,
  };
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

async function setCampaignDraftInDb() {
  await pool.query(
    `UPDATE campaigns
        SET status = 'draft',
            published_at = NULL
      WHERE id = 'camp-2026-fall'`
  );
}

describe('02 — Campaigns & Interview Setup (C1, C3, C4, R1)', () => {
  let execToken;
  let studentToken;
  let interviewerToken;

  before(async () => {
    await resetAndSeed();
    execToken = await loginAs('exec@clubflow.test', 'exec-demo');
    studentToken = await loginAs('studenta@clubflow.test', 'studenta-demo');
    interviewerToken = await loginAs('int-content@clubflow.test', 'int-content-demo');
    assert.equal(typeof execToken, 'string');
    assert.equal(typeof studentToken, 'string');
    assert.equal(typeof interviewerToken, 'string');
  });

  beforeEach(async () => {
    await resetAndSeed();
  });

  after(async () => {
    await closeDb();
  });

  describe('GET /api/campaign/public & GET /api/campaign', () => {
    it('returns published public campaign without auth and omits executive-only fields', async () => {
      const res = await api().get('/api/campaign/public');

      assert.equal(res.status, 200);
      const campaign = res.body?.campaign;
      assert.ok(campaign && typeof campaign === 'object');
      assert.equal(campaign.id, 'camp-2026-fall');
      assert.equal(campaign.name, 'SAB Recruitment 2026');
      assert.equal(campaign.clubName, 'Student Activities Board (SAB)');
      assert.equal(typeof campaign.description, 'string');
      assert.ok(campaign.description.length > 0);
      assert.equal(campaign.openingDate, '2026-11-10');
      assert.equal(campaign.closingDate, '2026-11-30');
      assert.equal(campaign.interviewDate, '2026-12-07');
      assert.equal(typeof campaign.instructions, 'string');
      assert.ok(campaign.instructions.length > 0);
      assert.equal(campaign.status, 'published');
      assert.equal(campaign.applicationsOpen, true);
      assert.equal(typeof campaign.publishedAt, 'string');
      assert.ok(campaign.publishedAt.length > 0);
      assert.equal(campaign.slotDurationMinutes, 20);
      assert.ok(Array.isArray(campaign.availableTimeSlots));
      assert.equal(campaign.availableTimeSlots.length, 9);
      assert.ok(campaign.availableTimeSlots.includes('09:00-09:20'));
      assert.ok(Array.isArray(campaign.positions));
      assert.equal(campaign.positions.length, 4);

      const contentPos = campaign.positions.find((p) => p.id === 'pos-content');
      assert.deepEqual(contentPos, SEED_POSITIONS[0]);

      assert.equal('isReadOnly' in campaign, false, 'Public view must not leak isReadOnly');
      assert.equal('draftSavedAt' in campaign, false, 'Public view must not leak draftSavedAt');
    });

    it('returns full campaign config for executive and rejects non-executives (403) and unauthenticated callers (401)', async () => {
      const execRes = await api().get('/api/campaign').set('Authorization', `Bearer ${execToken}`);

      assert.equal(execRes.status, 200);
      const campaign = execRes.body?.campaign;
      assert.ok(campaign && typeof campaign === 'object');
      assert.equal(campaign.id, 'camp-2026-fall');
      assert.equal(campaign.name, 'SAB Recruitment 2026');
      assert.equal(campaign.status, 'published');
      assert.equal(campaign.applicationsOpen, true);
      assert.equal(campaign.isReadOnly, false);
      assert.equal(typeof campaign.draftSavedAt, 'string');
      assert.ok(campaign.draftSavedAt.length > 0);
      assert.equal(typeof campaign.publishedAt, 'string');
      assert.ok(Array.isArray(campaign.positions));
      assert.equal(campaign.positions.length, 4);

      const studentRes = await api()
        .get('/api/campaign')
        .set('Authorization', `Bearer ${studentToken}`);
      assert.equal(studentRes.status, 403);
      assertStandardError(studentRes.body, 'FORBIDDEN');

      const interviewerRes = await api()
        .get('/api/campaign')
        .set('Authorization', `Bearer ${interviewerToken}`);
      assert.equal(interviewerRes.status, 403);
      assertStandardError(interviewerRes.body, 'FORBIDDEN');

      const unauthRes = await api().get('/api/campaign');
      assert.equal(unauthRes.status, 401);
      assertStandardError(unauthRes.body, 'UNAUTHORIZED');
    });

    it('returns 404 CAMPAIGN_NOT_PUBLISHED on public endpoint when campaign is draft, while executive GET /api/campaign returns 200 draft', async () => {
      await setCampaignDraftInDb();

      const execRes = await api().get('/api/campaign').set('Authorization', `Bearer ${execToken}`);
      assert.equal(execRes.status, 200);
      assert.equal(execRes.body?.campaign?.status, 'draft');
      assert.equal(execRes.body?.campaign?.applicationsOpen, false);
      assert.equal(execRes.body?.campaign?.isReadOnly, false);

      const publicRes = await api().get('/api/campaign/public');
      assert.equal(publicRes.status, 404);
      assertStandardError(publicRes.body, 'CAMPAIGN_NOT_PUBLISHED');
    });

    it('returns 404 CAMPAIGN_NOT_PUBLISHED on public endpoint when database has no campaign', async () => {
      const seededPublicRes = await api().get('/api/campaign/public');
      assert.equal(seededPublicRes.status, 200);

      await resetEmpty();

      const emptyPublicRes = await api().get('/api/campaign/public');
      assert.equal(emptyPublicRes.status, 404);
      assertStandardError(emptyPublicRes.body, 'CAMPAIGN_NOT_PUBLISHED');
    });
  });

  describe('PUT /api/campaign/draft', () => {
    it('saves draft edits (including adding and removing a position row), updates draftSavedAt, and persists to DB', async () => {
      const beforeRes = await api()
        .get('/api/campaign')
        .set('Authorization', `Bearer ${execToken}`);
      assert.equal(beforeRes.status, 200);
      const initialDraftSavedAt = beforeRes.body.campaign.draftSavedAt;

      const addedPosition = {
        department: 'Creative Arts',
        title: 'Video Production Lead',
        quota: 2,
        description: 'Film and edit campus event highlight videos.',
        requirements: 'Experience with Premiere Pro or DaVinci Resolve.',
      };

      const addRes = await api()
        .put('/api/campaign/draft')
        .set('Authorization', `Bearer ${execToken}`)
        .send(
          buildValidCampaignPayload({
            name: 'SAB Recruitment 2026 — Updated Draft',
            description: 'Updated campaign overview saved in draft mode.',
            positions: [...SEED_POSITIONS.map((p) => ({ ...p })), addedPosition],
          })
        );

      assert.equal(addRes.status, 200);
      assert.equal(addRes.body?.campaign?.name, 'SAB Recruitment 2026 — Updated Draft');
      assert.equal(
        addRes.body?.campaign?.description,
        'Updated campaign overview saved in draft mode.'
      );
      assert.equal(typeof addRes.body?.campaign?.draftSavedAt, 'string');
      assert.notEqual(addRes.body.campaign.draftSavedAt, initialDraftSavedAt);
      assert.equal(addRes.body?.campaign?.positions?.length, 5);

      const createdPos = addRes.body.campaign.positions.find(
        (p) => p.title === 'Video Production Lead'
      );
      assert.ok(createdPos, 'Newly added position should be returned');
      assert.equal(typeof createdPos.id, 'string');
      assert.ok(createdPos.id.length > 0);
      assert.equal(createdPos.quota, 2);

      const afterAddRes = await api()
        .get('/api/campaign')
        .set('Authorization', `Bearer ${execToken}`);
      assert.equal(afterAddRes.status, 200);
      assert.equal(afterAddRes.body?.campaign?.name, 'SAB Recruitment 2026 — Updated Draft');
      assert.equal(
        afterAddRes.body?.campaign?.description,
        'Updated campaign overview saved in draft mode.'
      );
      assert.equal(afterAddRes.body?.campaign?.draftSavedAt, addRes.body.campaign.draftSavedAt);
      assert.equal(afterAddRes.body?.campaign?.positions?.length, 5);
      assert.ok(
        afterAddRes.body.campaign.positions.some((p) => p.id === createdPos.id),
        'Added position must persist in DB'
      );

      const removeRes = await api()
        .put('/api/campaign/draft')
        .set('Authorization', `Bearer ${execToken}`)
        .send(
          buildValidCampaignPayload({
            name: 'SAB Recruitment 2026 — Trimmed Draft',
            positions: SEED_POSITIONS.map((p) => ({ ...p })),
          })
        );

      assert.equal(removeRes.status, 200);
      assert.equal(removeRes.body?.campaign?.positions?.length, 4);
      assert.equal(
        removeRes.body.campaign.positions.some((p) => p.id === createdPos.id),
        false,
        'Removed position should no longer be returned'
      );

      const afterRemoveRes = await api()
        .get('/api/campaign')
        .set('Authorization', `Bearer ${execToken}`);
      assert.equal(afterRemoveRes.status, 200);
      assert.equal(afterRemoveRes.body?.campaign?.name, 'SAB Recruitment 2026 — Trimmed Draft');
      assert.equal(afterRemoveRes.body?.campaign?.positions?.length, 4);
      assert.equal(
        afterRemoveRes.body.campaign.positions.some((p) => p.id === createdPos.id),
        false,
        'Removed position must be removed from DB'
      );
    });

    it('rejects malformed draft field types with 400 VALIDATION_ERROR and error.fields while accepting valid drafts', async () => {
      const nonArrayPositionsRes = await api()
        .put('/api/campaign/draft')
        .set('Authorization', `Bearer ${execToken}`)
        .send({
          name: 'SAB Recruitment 2026',
          positions: 'not-an-array',
        });

      assert.equal(nonArrayPositionsRes.status, 400);
      assertStandardError(nonArrayPositionsRes.body, 'VALIDATION_ERROR');
      assertNonEmptyFieldError(nonArrayPositionsRes.body.error.fields, 'positions');

      const stringQuotaRes = await api()
        .put('/api/campaign/draft')
        .set('Authorization', `Bearer ${execToken}`)
        .send({
          name: 'SAB Recruitment 2026',
          positions: [
            {
              ...SEED_POSITIONS[0],
              quota: 'three',
            },
          ],
        });

      assert.equal(stringQuotaRes.status, 400);
      assertStandardError(stringQuotaRes.body, 'VALIDATION_ERROR');
      assertNonEmptyFieldError(stringQuotaRes.body.error.fields, 'positions[0].quota');

      const validRes = await api()
        .put('/api/campaign/draft')
        .set('Authorization', `Bearer ${execToken}`)
        .send(buildValidCampaignPayload());
      assert.equal(validRes.status, 200);
    });

    it('blocks non-executives with 403 FORBIDDEN while allowing executive draft saves', async () => {
      const studentRes = await api()
        .put('/api/campaign/draft')
        .set('Authorization', `Bearer ${studentToken}`)
        .send(buildValidCampaignPayload());
      assert.equal(studentRes.status, 403);
      assertStandardError(studentRes.body, 'FORBIDDEN');

      const interviewerRes = await api()
        .put('/api/campaign/draft')
        .set('Authorization', `Bearer ${interviewerToken}`)
        .send(buildValidCampaignPayload());
      assert.equal(interviewerRes.status, 403);
      assertStandardError(interviewerRes.body, 'FORBIDDEN');

      const execRes = await api()
        .put('/api/campaign/draft')
        .set('Authorization', `Bearer ${execToken}`)
        .send(buildValidCampaignPayload());
      assert.equal(execRes.status, 200);
    });
  });

  describe('Rule R1 — POST /api/campaign/publish', () => {
    it('rejects invalid draft publish payloads with 400 VALIDATION_ERROR, keeps campaign in draft, and publishes when valid', async () => {
      await setCampaignDraftInDb();

      const invalidRes = await api()
        .post('/api/campaign/publish')
        .set('Authorization', `Bearer ${execToken}`)
        .send({
          name: 'SAB Recruitment 2026',
          clubName: 'Student Activities Board (SAB)',
          description: '',
          openingDate: '2026-11-30',
          closingDate: '2026-11-10',
          interviewDate: '2026-11-05',
          instructions: 'Submit your CV in PDF.',
          positions: [
            {
              id: 'pos-content',
              department: 'Media & Communications',
              title: 'Content Team Specialist',
              quota: 0,
              description: 'Write social media posts.',
              requirements: 'Copywriting skills.',
            },
          ],
        });

      assert.equal(invalidRes.status, 400);
      assertStandardError(invalidRes.body, 'VALIDATION_ERROR');
      assertNonEmptyFieldError(invalidRes.body.error.fields, 'description');
      assertNonEmptyFieldError(invalidRes.body.error.fields, 'closingDate');
      assertNonEmptyFieldError(invalidRes.body.error.fields, 'interviewDate');
      assertNonEmptyFieldError(invalidRes.body.error.fields, 'positions[0].quota');

      const equalDatesAndEmptyPositionsRes = await api()
        .post('/api/campaign/publish')
        .set('Authorization', `Bearer ${execToken}`)
        .send(
          buildValidCampaignPayload({
            openingDate: '2026-11-10',
            closingDate: '2026-11-10',
            interviewDate: '2026-11-10',
            positions: [],
          })
        );

      assert.equal(equalDatesAndEmptyPositionsRes.status, 400);
      assertStandardError(equalDatesAndEmptyPositionsRes.body, 'VALIDATION_ERROR');
      assertNonEmptyFieldError(equalDatesAndEmptyPositionsRes.body.error.fields, 'closingDate');
      assertNonEmptyFieldError(equalDatesAndEmptyPositionsRes.body.error.fields, 'interviewDate');
      assertNonEmptyFieldError(equalDatesAndEmptyPositionsRes.body.error.fields, 'positions');

      const stillDraftRes = await api()
        .get('/api/campaign')
        .set('Authorization', `Bearer ${execToken}`);
      assert.equal(stillDraftRes.status, 200);
      assert.equal(stillDraftRes.body?.campaign?.status, 'draft');

      const stillHiddenPublicRes = await api().get('/api/campaign/public');
      assert.equal(stillHiddenPublicRes.status, 404);
      assertStandardError(stillHiddenPublicRes.body, 'CAMPAIGN_NOT_PUBLISHED');

      const publishRes = await api()
        .post('/api/campaign/publish')
        .set('Authorization', `Bearer ${execToken}`)
        .send(buildValidCampaignPayload());

      assert.equal(publishRes.status, 200);
      assert.equal(publishRes.body?.campaign?.status, 'published');
      assert.equal(publishRes.body?.campaign?.applicationsOpen, true);
      assert.equal(typeof publishRes.body?.campaign?.publishedAt, 'string');
      assert.ok(publishRes.body.campaign.publishedAt.length > 0);

      const publicRes = await api().get('/api/campaign/public');
      assert.equal(publicRes.status, 200);
      assert.equal(publicRes.body?.campaign?.status, 'published');
      assert.equal(publicRes.body?.campaign?.applicationsOpen, true);
    });

    it('blocks non-executives from publishing with 403 FORBIDDEN while allowing executive publish', async () => {
      const studentRes = await api()
        .post('/api/campaign/publish')
        .set('Authorization', `Bearer ${studentToken}`)
        .send(buildValidCampaignPayload());
      assert.equal(studentRes.status, 403);
      assertStandardError(studentRes.body, 'FORBIDDEN');

      const execRes = await api()
        .post('/api/campaign/publish')
        .set('Authorization', `Bearer ${execToken}`)
        .send(buildValidCampaignPayload());
      assert.equal(execRes.status, 200);
      assert.equal(execRes.body?.campaign?.status, 'published');
    });
  });

  describe('applicationsOpen vs APP_TODAY & POST /api/campaign/close', () => {
    it('computes applicationsOpen using APP_TODAY (2026-11-18): true inside window, false when closed by date', async () => {
      const activeRes = await api()
        .post('/api/campaign/publish')
        .set('Authorization', `Bearer ${execToken}`)
        .send(
          buildValidCampaignPayload({
            openingDate: '2026-11-10',
            closingDate: '2026-11-30',
            interviewDate: '2026-12-07',
          })
        );

      assert.equal(activeRes.status, 200);
      assert.equal(activeRes.body?.campaign?.status, 'published');
      assert.equal(activeRes.body?.campaign?.applicationsOpen, true);

      const activePublicRes = await api().get('/api/campaign/public');
      assert.equal(activePublicRes.status, 200);
      assert.equal(activePublicRes.body?.campaign?.applicationsOpen, true);

      const expiredRes = await api()
        .post('/api/campaign/publish')
        .set('Authorization', `Bearer ${execToken}`)
        .send(
          buildValidCampaignPayload({
            openingDate: '2026-11-01',
            closingDate: '2026-11-15',
            interviewDate: '2026-12-07',
          })
        );

      assert.equal(expiredRes.status, 200);
      assert.equal(expiredRes.body?.campaign?.status, 'published');
      assert.equal(expiredRes.body?.campaign?.applicationsOpen, false);

      const expiredPublicRes = await api().get('/api/campaign/public');
      assert.equal(expiredPublicRes.status, 200);
      assert.equal(expiredPublicRes.body?.campaign?.status, 'published');
      assert.equal(expiredPublicRes.body?.campaign?.applicationsOpen, false);

      const expiredExecRes = await api()
        .get('/api/campaign')
        .set('Authorization', `Bearer ${execToken}`);
      assert.equal(expiredExecRes.status, 200);
      assert.equal(expiredExecRes.body?.campaign?.applicationsOpen, false);
    });

    it('rejects POST /api/campaign/close with 409 CAMPAIGN_NOT_PUBLISHED when campaign is draft', async () => {
      await setCampaignDraftInDb();

      const beforeRes = await api()
        .get('/api/campaign')
        .set('Authorization', `Bearer ${execToken}`);
      assert.equal(beforeRes.status, 200);
      assert.equal(beforeRes.body?.campaign?.status, 'draft');

      const closeRes = await api()
        .post('/api/campaign/close')
        .set('Authorization', `Bearer ${execToken}`)
        .send({});
      assert.equal(closeRes.status, 409);
      assertStandardError(closeRes.body, 'CAMPAIGN_NOT_PUBLISHED');

      const afterRes = await api().get('/api/campaign').set('Authorization', `Bearer ${execToken}`);
      assert.equal(afterRes.status, 200);
      assert.equal(afterRes.body?.campaign?.status, 'draft');
    });

    it('closes a published campaign (status: closed, applicationsOpen: false) and reflects it on public view while blocking non-executives', async () => {
      const studentRes = await api()
        .post('/api/campaign/close')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({});
      assert.equal(studentRes.status, 403);
      assertStandardError(studentRes.body, 'FORBIDDEN');

      const closeRes = await api()
        .post('/api/campaign/close')
        .set('Authorization', `Bearer ${execToken}`)
        .send({});
      assert.equal(closeRes.status, 200);
      assert.equal(closeRes.body?.campaign?.status, 'closed');
      assert.equal(closeRes.body?.campaign?.applicationsOpen, false);

      const publicRes = await api().get('/api/campaign/public');
      assert.equal(publicRes.status, 200);
      assert.equal(publicRes.body?.campaign?.status, 'closed');
      assert.equal(publicRes.body?.campaign?.applicationsOpen, false);

      const execRes = await api().get('/api/campaign').set('Authorization', `Bearer ${execToken}`);
      assert.equal(execRes.status, 200);
      assert.equal(execRes.body?.campaign?.status, 'closed');
      assert.equal(execRes.body?.campaign?.applicationsOpen, false);
    });
  });

  describe('Unknown and sensitive fields handling', () => {
    it('rejects (400) or strips unknown/sensitive fields on PUT /api/campaign/draft, POST /api/campaign/publish, and PUT /api/interview-setup', async () => {
      const extraFields = {
        status: 'confirmed',
        isReadOnly: true,
        unknownExtra: 'x',
      };

      // 1. PUT /api/campaign/draft
      const draftRes = await api()
        .put('/api/campaign/draft')
        .set('Authorization', `Bearer ${execToken}`)
        .send(buildValidCampaignPayload(extraFields));

      assert.ok(
        draftRes.status === 200 || draftRes.status === 400,
        `Expected 200 or 400 for extra fields on PUT /api/campaign/draft, got ${draftRes.status}`
      );
      if (draftRes.status === 400) {
        assertStandardError(draftRes.body, 'VALIDATION_ERROR');
      } else {
        assert.notEqual(draftRes.body?.campaign?.status, 'confirmed');
        assert.equal(draftRes.body?.campaign?.isReadOnly, false);
        assert.equal('unknownExtra' in (draftRes.body?.campaign || {}), false);
      }

      const afterDraftGet = await api()
        .get('/api/campaign')
        .set('Authorization', `Bearer ${execToken}`);
      assert.equal(afterDraftGet.status, 200);
      assert.notEqual(afterDraftGet.body?.campaign?.status, 'confirmed');
      assert.equal(afterDraftGet.body?.campaign?.isReadOnly, false);
      assert.equal('unknownExtra' in (afterDraftGet.body?.campaign || {}), false);

      // 2. POST /api/campaign/publish
      const publishRes = await api()
        .post('/api/campaign/publish')
        .set('Authorization', `Bearer ${execToken}`)
        .send(buildValidCampaignPayload(extraFields));

      assert.ok(
        publishRes.status === 200 || publishRes.status === 400,
        `Expected 200 or 400 for extra fields on POST /api/campaign/publish, got ${publishRes.status}`
      );
      if (publishRes.status === 400) {
        assertStandardError(publishRes.body, 'VALIDATION_ERROR');
      } else {
        assert.equal(publishRes.body?.campaign?.status, 'published');
        assert.equal(publishRes.body?.campaign?.isReadOnly, false);
        assert.equal('unknownExtra' in (publishRes.body?.campaign || {}), false);
      }

      const afterPublishGet = await api()
        .get('/api/campaign')
        .set('Authorization', `Bearer ${execToken}`);
      assert.equal(afterPublishGet.status, 200);
      assert.equal(afterPublishGet.body?.campaign?.status, 'published');
      assert.equal(afterPublishGet.body?.campaign?.isReadOnly, false);
      assert.equal('unknownExtra' in (afterPublishGet.body?.campaign || {}), false);

      // 3. PUT /api/interview-setup
      const setupRes = await api()
        .put('/api/interview-setup')
        .set('Authorization', `Bearer ${execToken}`)
        .send(buildValidInterviewSetupPayload(extraFields));

      assert.ok(
        setupRes.status === 200 || setupRes.status === 400,
        `Expected 200 or 400 for extra fields on PUT /api/interview-setup, got ${setupRes.status}`
      );
      if (setupRes.status === 400) {
        assertStandardError(setupRes.body, 'VALIDATION_ERROR');
      } else {
        assert.equal(setupRes.body?.setup?.isReadOnly, false);
        assert.equal('unknownExtra' in (setupRes.body?.setup || {}), false);
        assert.equal('status' in (setupRes.body?.setup || {}), false);
      }

      const afterSetupGet = await api()
        .get('/api/interview-setup')
        .set('Authorization', `Bearer ${execToken}`);
      assert.equal(afterSetupGet.status, 200);
      assert.equal(afterSetupGet.body?.setup?.isReadOnly, false);
      assert.equal('unknownExtra' in (afterSetupGet.body?.setup || {}), false);
    });
  });

  describe('GET /api/interview-setup & PUT /api/interview-setup', () => {
    it('returns full interview setup for executive and blocks non-executives (403) and unauthenticated callers (401)', async () => {
      const execRes = await api()
        .get('/api/interview-setup')
        .set('Authorization', `Bearer ${execToken}`);

      assert.equal(execRes.status, 200);
      const setup = execRes.body?.setup;
      assert.ok(setup && typeof setup === 'object');
      assert.equal(setup.campaignId, 'camp-2026-fall');
      assert.equal(setup.interviewDate, '2026-12-07');
      assert.equal(setup.slotDurationMinutes, 20);
      assert.equal(setup.isReadOnly, false);
      assert.deepEqual(setup.selectedRoomIds, ['room-a', 'room-b', 'room-c']);
      assert.ok(Array.isArray(setup.rooms));
      assert.equal(setup.rooms.length, 3);
      assert.ok(
        setup.rooms.some(
          (r) => r.id === 'room-a' && typeof r.name === 'string' && typeof r.location === 'string'
        )
      );
      assert.ok(Array.isArray(setup.positions));
      assert.equal(setup.positions.length, 4);
      assert.ok(
        setup.positions.some(
          (p) =>
            p.id === 'pos-content' &&
            typeof p.title === 'string' &&
            typeof p.department === 'string'
        )
      );
      assert.ok(Array.isArray(setup.availableSlots));
      assert.equal(setup.availableSlots.length, 9);
      assert.ok(setup.availableSlots.includes('09:00-09:20'));
      assert.ok(Array.isArray(setup.interviewers));
      assert.equal(setup.interviewers.length, 3);

      const intContent = setup.interviewers.find((iv) => iv.id === 'u-int-content');
      assert.ok(intContent);
      assert.equal(intContent.name, 'Trần Gia Huy');
      assert.equal(intContent.email, 'int-content@clubflow.test');
      assert.deepEqual(intContent.positionIds, ['pos-content', 'pos-design']);
      assert.ok(Array.isArray(intContent.availableSlots) && intContent.availableSlots.length > 0);

      const studentRes = await api()
        .get('/api/interview-setup')
        .set('Authorization', `Bearer ${studentToken}`);
      assert.equal(studentRes.status, 403);
      assertStandardError(studentRes.body, 'FORBIDDEN');

      const interviewerRes = await api()
        .get('/api/interview-setup')
        .set('Authorization', `Bearer ${interviewerToken}`);
      assert.equal(interviewerRes.status, 403);
      assertStandardError(interviewerRes.body, 'FORBIDDEN');

      const unauthRes = await api().get('/api/interview-setup');
      assert.equal(unauthRes.status, 401);
      assertStandardError(unauthRes.body, 'UNAUTHORIZED');
    });

    it('rejects invalid duration, empty/unknown rooms, unknown position/interviewer IDs, and bad slot formats with 400 VALIDATION_ERROR', async () => {
      const badDurationAndRoomsRes = await api()
        .put('/api/interview-setup')
        .set('Authorization', `Bearer ${execToken}`)
        .send({
          slotDurationMinutes: 25,
          selectedRoomIds: [],
          interviewers: [
            {
              id: 'u-int-content',
              positionIds: ['pos-content'],
              availableSlots: ['09:00-09:20'],
            },
          ],
        });

      assert.equal(badDurationAndRoomsRes.status, 400);
      assertStandardError(badDurationAndRoomsRes.body, 'VALIDATION_ERROR');
      assertNonEmptyFieldError(badDurationAndRoomsRes.body.error.fields, 'slotDurationMinutes');
      assertNonEmptyFieldError(badDurationAndRoomsRes.body.error.fields, 'selectedRoomIds');

      const unknownRoomRes = await api()
        .put('/api/interview-setup')
        .set('Authorization', `Bearer ${execToken}`)
        .send(
          buildValidInterviewSetupPayload({
            selectedRoomIds: ['room-does-not-exist'],
          })
        );

      assert.equal(unknownRoomRes.status, 400);
      assertStandardError(unknownRoomRes.body, 'VALIDATION_ERROR');
      assert.ok(
        Object.keys(unknownRoomRes.body.error.fields).some((k) => k.startsWith('selectedRoomIds')),
        'Expected error.fields to report invalid selectedRoomIds'
      );

      const unknownInterviewerRes = await api()
        .put('/api/interview-setup')
        .set('Authorization', `Bearer ${execToken}`)
        .send(
          buildValidInterviewSetupPayload({
            interviewers: [
              {
                id: 'u-nonexistent-interviewer',
                positionIds: ['pos-content'],
                availableSlots: ['09:00-09:20'],
              },
            ],
          })
        );

      assert.equal(unknownInterviewerRes.status, 400);
      assertStandardError(unknownInterviewerRes.body, 'VALIDATION_ERROR');
      assert.ok(
        Object.keys(unknownInterviewerRes.body.error.fields).some((k) =>
          k.includes('interviewers')
        ),
        'Expected error.fields to report unknown interviewer ID'
      );

      const unknownPositionRes = await api()
        .put('/api/interview-setup')
        .set('Authorization', `Bearer ${execToken}`)
        .send(
          buildValidInterviewSetupPayload({
            interviewers: [
              {
                id: 'u-int-content',
                positionIds: ['pos-does-not-exist'],
                availableSlots: ['09:00-09:20'],
              },
            ],
          })
        );

      assert.equal(unknownPositionRes.status, 400);
      assertStandardError(unknownPositionRes.body, 'VALIDATION_ERROR');
      assert.ok(
        Object.keys(unknownPositionRes.body.error.fields).some(
          (k) => k.includes('interviewers') || k.includes('positionIds')
        ),
        'Expected error.fields to report unknown position ID'
      );

      const badSlotFormatRes = await api()
        .put('/api/interview-setup')
        .set('Authorization', `Bearer ${execToken}`)
        .send(
          buildValidInterviewSetupPayload({
            interviewers: [
              {
                id: 'u-int-content',
                positionIds: ['pos-content'],
                availableSlots: ['9am to 10am'],
              },
            ],
          })
        );

      assert.equal(badSlotFormatRes.status, 400);
      assertStandardError(badSlotFormatRes.body, 'VALIDATION_ERROR');
      assert.ok(
        Object.keys(badSlotFormatRes.body.error.fields).some(
          (k) => k.includes('interviewers') || k.includes('availableSlots')
        ),
        'Expected error.fields to report invalid slot format'
      );

      const verifyUnchangedRes = await api()
        .get('/api/interview-setup')
        .set('Authorization', `Bearer ${execToken}`);
      assert.equal(verifyUnchangedRes.status, 200);
      assert.equal(verifyUnchangedRes.body?.setup?.slotDurationMinutes, 20);
    });

    it('persists valid PUT /api/interview-setup updates (slotDurationMinutes: 30, rooms, interviewers) and rejects non-executives with 403', async () => {
      const updatedPayload = {
        slotDurationMinutes: 30,
        selectedRoomIds: ['room-a', 'room-c'],
        interviewers: [
          {
            id: 'u-int-content',
            positionIds: ['pos-content'],
            availableSlots: ['09:00-09:30', '09:30-10:00', '10:00-10:30'],
          },
          {
            id: 'u-int-comms',
            positionIds: ['pos-comms', 'pos-design'],
            availableSlots: ['09:00-09:30', '10:30-11:00'],
          },
        ],
      };

      const studentRes = await api()
        .put('/api/interview-setup')
        .set('Authorization', `Bearer ${studentToken}`)
        .send(updatedPayload);
      assert.equal(studentRes.status, 403);
      assertStandardError(studentRes.body, 'FORBIDDEN');

      const putRes = await api()
        .put('/api/interview-setup')
        .set('Authorization', `Bearer ${execToken}`)
        .send(updatedPayload);

      assert.equal(putRes.status, 200);
      const setup = putRes.body?.setup;
      assert.ok(setup && typeof setup === 'object');
      assert.equal(setup.slotDurationMinutes, 30);
      assert.deepEqual(setup.selectedRoomIds, ['room-a', 'room-c']);
      assert.ok(Array.isArray(setup.availableSlots));
      assert.ok(setup.availableSlots.includes('09:00-09:30'));
      assert.equal(setup.interviewers.length, 2);

      const putContentIv = setup.interviewers.find((iv) => iv.id === 'u-int-content');
      assert.ok(putContentIv);
      assert.equal(putContentIv.name, 'Trần Gia Huy');
      assert.equal(putContentIv.email, 'int-content@clubflow.test');
      assert.deepEqual(putContentIv.positionIds, ['pos-content']);
      assert.deepEqual(putContentIv.availableSlots, ['09:00-09:30', '09:30-10:00', '10:00-10:30']);

      const putCommsIv = setup.interviewers.find((iv) => iv.id === 'u-int-comms');
      assert.ok(putCommsIv);
      assert.deepEqual(putCommsIv.positionIds, ['pos-comms', 'pos-design']);
      assert.deepEqual(putCommsIv.availableSlots, ['09:00-09:30', '10:30-11:00']);

      const getRes = await api()
        .get('/api/interview-setup')
        .set('Authorization', `Bearer ${execToken}`);

      assert.equal(getRes.status, 200);
      const persisted = getRes.body?.setup;
      assert.equal(persisted.slotDurationMinutes, 30);
      assert.deepEqual(persisted.selectedRoomIds, ['room-a', 'room-c']);
      assert.ok(Array.isArray(persisted.availableSlots));
      assert.ok(persisted.availableSlots.includes('09:00-09:30'));
      assert.equal(persisted.interviewers.length, 2);

      const persistedContentIv = persisted.interviewers.find((iv) => iv.id === 'u-int-content');
      assert.deepEqual(persistedContentIv?.positionIds, ['pos-content']);
      assert.deepEqual(persistedContentIv?.availableSlots, [
        '09:00-09:30',
        '09:30-10:00',
        '10:00-10:30',
      ]);

      const persistedCommsIv = persisted.interviewers.find((iv) => iv.id === 'u-int-comms');
      assert.deepEqual(persistedCommsIv?.positionIds, ['pos-comms', 'pos-design']);
      assert.deepEqual(persistedCommsIv?.availableSlots, ['09:00-09:30', '10:30-11:00']);
    });
  });
});
