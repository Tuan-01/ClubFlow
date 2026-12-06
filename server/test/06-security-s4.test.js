import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  api,
  resetAndSeed,
  closeDb,
  loginAs
} from './helpers.js';

import { SEED_A01_INTERNAL_NOTE } from '../src/db/seed.js';

let execToken;
let studentAToken;
let studentBToken;
let contentToken;
let commsToken;

before(async () => {
  await resetAndSeed();

  execToken = await loginAs('exec@clubflow.test', 'exec-demo');
  studentAToken = await loginAs('studenta@clubflow.test', 'studenta-demo');
  studentBToken = await loginAs('studentb@clubflow.test', 'studentb-demo');
  contentToken = await loginAs('int-content@clubflow.test', 'int-content-demo');
  commsToken = await loginAs('int-comms@clubflow.test', 'int-comms-demo');

  assert.ok(execToken);
  assert.ok(studentAToken);
  assert.ok(studentBToken);
  assert.ok(contentToken);
  assert.ok(commsToken);
});

beforeEach(async () => {
  await resetAndSeed();
});

after(async () => {
  await closeDb();
});

function pdfParser(res, callback) {
  const chunks = [];

  res.on('data', (chunk) => chunks.push(chunk));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
}

function responseText(response) {
  if (Buffer.isBuffer(response.body)) {
    return response.body.toString('utf8');
  }

  if (typeof response.text === 'string') {
    return response.text;
  }

  return JSON.stringify(response.body ?? {});
}

function assertNoInternalNote(response, description) {
  assert.equal(
    responseText(response).includes(SEED_A01_INTERNAL_NOTE),
    false,
    `S4: internalNote leaked through ${description}`
  );
}

async function prepareConfirmedSchedule() {
  let response = await api()
    .post('/api/campaign/close')
    .set('Authorization', `Bearer ${execToken}`)
    .send({});

  assert.equal(response.status, 200);

  for (const [applicationId, decision] of [
    ['A01', 'shortlisted'],
    ['A02', 'shortlisted'],
    ['A07', 'rejected']
  ]) {
    response = await api()
      .patch(`/api/applications/${applicationId}/decision`)
      .set('Authorization', `Bearer ${execToken}`)
      .send({ decision });

    assert.equal(response.status, 200);
  }

  response = await api()
    .post('/api/schedule/generate')
    .set('Authorization', `Bearer ${execToken}`)
    .send({
      date: '2026-12-07',
      windowStart: '09:00',
      windowEnd: '12:00',
      slotDurationMinutes: 20
    });

  assert.equal(response.status, 200);

  const assignments = response.body.schedule.assignments;
  assert.ok(assignments.length > 0);

  const a01Assignment = assignments.find(
    (item) => item.applicationId === 'A01'
  );

  assert.ok(a01Assignment, 'A01 must have a generated interview assignment');
  assert.equal(
    a01Assignment.interviewerId,
    'u-int-content',
    'A01 should be assigned to int-content'
  );

  response = await api()
    .post('/api/schedule/confirm')
    .set('Authorization', `Bearer ${execToken}`)
    .send({});

  assert.equal(response.status, 200);
  assert.equal(response.body.schedule.status, 'confirmed');

  return { assignments, a01Assignment };
}

async function assertApplicantGetResponsesDoNotLeak(token) {
  const requests = [
    ['/api/auth/me', 'GET /api/auth/me'],
    ['/api/campaign/public', 'GET /api/campaign/public'],
    ['/api/applications/mine', 'GET /api/applications/mine'],
    ['/api/applications/A01', 'GET /api/applications/A01'],
    ['/api/notifications', 'GET /api/notifications']
  ];

  for (const [url, description] of requests) {
    const response = await api()
      .get(url)
      .set('Authorization', `Bearer ${token}`);

    assert.equal(response.status, 200, `${description} should be accessible`);
    assertNoInternalNote(response, description);
  }

  const cvResponse = await api()
    .get('/api/applications/A01/cv')
    .set('Authorization', `Bearer ${token}`)
    .buffer(true)
    .parse(pdfParser);

  assert.equal(cvResponse.status, 200);
  assertNoInternalNote(cvResponse, 'GET /api/applications/A01/cv');
}

async function assertInterviewerGetResponsesDoNotLeak(token) {
  const requests = [
    ['/api/auth/me', 'GET /api/auth/me'],
    ['/api/campaign/public', 'GET /api/campaign/public'],
    ['/api/interviews/mine', 'GET /api/interviews/mine'],
    ['/api/notifications', 'GET /api/notifications']
  ];

  for (const [url, description] of requests) {
    const response = await api()
      .get(url)
      .set('Authorization', `Bearer ${token}`);

    assert.equal(response.status, 200, `${description} should be accessible`);
    assertNoInternalNote(response, description);

    if (url === '/api/interviews/mine') {
      for (const interview of response.body.interviews) {
        const detailResponse = await api()
          .get(`/api/applications/${interview.applicationId}`)
          .set('Authorization', `Bearer ${token}`);

        assert.equal(detailResponse.status, 200);
        assertNoInternalNote(
          detailResponse,
          `GET /api/applications/${interview.applicationId}`
        );

        const cvResponse = await api()
          .get(`/api/applications/${interview.applicationId}/cv`)
          .set('Authorization', `Bearer ${token}`)
          .buffer(true)
          .parse(pdfParser);

        assert.equal(cvResponse.status, 200);
        assertNoInternalNote(
          cvResponse,
          `GET /api/applications/${interview.applicationId}/cv`
        );
      }
    }
  }
}

describe('S4 — Application ownership and role authorization', () => {
  it('should allow studentA to read A01 but deny studentB access to A01 and its CV', async () => {
    const ownDetail = await api()
      .get('/api/applications/A01')
      .set('Authorization', `Bearer ${studentAToken}`);

    assert.equal(ownDetail.status, 200);

    const ownCv = await api()
      .get('/api/applications/A01/cv')
      .set('Authorization', `Bearer ${studentAToken}`)
      .buffer(true)
      .parse(pdfParser);

    assert.equal(ownCv.status, 200);

    const otherDetail = await api()
      .get('/api/applications/A01')
      .set('Authorization', `Bearer ${studentBToken}`);

    assert.equal(otherDetail.status, 403);

    const otherCv = await api()
      .get('/api/applications/A01/cv')
      .set('Authorization', `Bearer ${studentBToken}`);

    assert.equal(otherCv.status, 403);

    const applicationList = await api()
  .get('/api/applications')
  .set('Authorization', `Bearer ${studentBToken}`);

assert.equal(applicationList.status, 403);

// studentB must still be able to list their own applications.
const ownApplications = await api()
    .get('/api/applications/mine')
    .set('Authorization', `Bearer ${studentBToken}`);

    assert.equal(ownApplications.status, 200);
    assert.ok(Array.isArray(ownApplications.body.applications));
    assert.ok(
      ownApplications.body.applications.some(
        (application) => application.id === 'A03'
      ),
      'studentB should see their own application A03'
    );

    assert.ok(
      ownApplications.body.applications.every(
        (application) => application.id !== 'A01'
      ),
      'studentB must not see studentA application A01'
    );
});

  it('should return 401 when opening a CV without an access token', async () => {
    const response = await api()
      .get('/api/applications/A01/cv');

    assert.equal(response.status, 401);
  });

  it('should deny int-comms access to A01 and its CV after C9', async () => {
    const { assignments, a01Assignment } = await prepareConfirmedSchedule();

    const detailResponse = await api()
      .get('/api/applications/A01')
      .set('Authorization', `Bearer ${commsToken}`);

    assert.equal(detailResponse.status, 403);

    const cvResponse = await api()
      .get('/api/applications/A01/cv')
      .set('Authorization', `Bearer ${commsToken}`);

    assert.equal(cvResponse.status, 403);

    const assessmentResponse = await api()
      .post(`/api/interviews/${a01Assignment.id}/assessment`)
      .set('Authorization', `Bearer ${commsToken}`)
      .send({
        recommendation: 'recommend',
        score: 8,
        feedback: 'Good communication and technical knowledge.'
      });

    assert.equal(assessmentResponse.status, 403);

    // Positive control: int-comms can access their own assigned application.
    const commsAssignment = assignments.find(
      (item) => item.interviewerId === 'u-int-comms'
    );

    assert.ok(commsAssignment, 'int-comms should have an assigned interview');

    const ownApplication = await api()
      .get(`/api/applications/${commsAssignment.applicationId}`)
      .set('Authorization', `Bearer ${commsToken}`);

    assert.equal(ownApplication.status, 200);

    const ownCv = await api()
      .get(`/api/applications/${commsAssignment.applicationId}/cv`)
      .set('Authorization', `Bearer ${commsToken}`)
      .buffer(true)
      .parse(pdfParser);

    assert.equal(ownCv.status, 200);

    const ownAssessment = await api()
      .post(`/api/interviews/${commsAssignment.id}/assessment`)
      .set('Authorization', `Bearer ${commsToken}`)
      .send({
      recommendation: 'recommend',
      score: 8,
      feedback: 'Good communication and technical knowledge.'
    });

    assert.equal(ownAssessment.status, 201);
  });

});

describe('S4 — Applicant cannot perform Executive operations', () => {
  it('should deny studentA screening, scheduling, and results operations', async () => {
    const requests = [
      {
        method: 'patch',
        url: '/api/applications/A01/decision',
        body: { decision: 'shortlisted' }
      },
      {
        method: 'patch',
        url: '/api/applications/A01/decision',
        body: { decision: 'rejected' }
      },
      {
        method: 'patch',
        url: '/api/schedule/assignments/sch-A01',
        body: { status: 'confirmed' }
      },
      {
        method: 'post',
        url: '/api/schedule/confirm',
        body: {}
      },
      {
        method: 'patch',
        url: '/api/results/A01',
        body: { finalResult: 'pass' }
      },
      {
        method: 'post',
        url: '/api/results/publish',
        body: {}
      }
    ];

    for (const request of requests) {
      const response = await api()[request.method](request.url)
        .set('Authorization', `Bearer ${studentAToken}`)
        .send(request.body);

      assert.equal(
        response.status,
        403,
        `studentA must not access ${request.method.toUpperCase()} ${request.url}`
      );
    }
  });
});

describe('S4 — internalNote must never leak to applicants or interviewers', () => {
  it('should hide A01 internalNote before C9, after C9, and after assessment submission', async () => {
    // Before C9
    await assertApplicantGetResponsesDoNotLeak(studentAToken);
    await assertInterviewerGetResponsesDoNotLeak(contentToken);
    await assertInterviewerGetResponsesDoNotLeak(commsToken);

    // After C9
    const { a01Assignment } = await prepareConfirmedSchedule();

    await assertApplicantGetResponsesDoNotLeak(studentAToken);
    await assertInterviewerGetResponsesDoNotLeak(contentToken);
    await assertInterviewerGetResponsesDoNotLeak(commsToken);

    // After assessment submission
    const assessmentResponse = await api()
      .post(`/api/interviews/${a01Assignment.id}/assessment`)
      .set('Authorization', `Bearer ${contentToken}`)
      .send({
        recommendation: 'recommend',
        score: 8,
        feedback: 'Good communication and technical knowledge.'
      });

    assert.equal(assessmentResponse.status, 201);

    await assertApplicantGetResponsesDoNotLeak(studentAToken);
    await assertInterviewerGetResponsesDoNotLeak(contentToken);
    await assertInterviewerGetResponsesDoNotLeak(commsToken);
  });
});
