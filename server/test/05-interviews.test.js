
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  api,
  resetAndSeed,
  closeDb,
  loginAs
} from './helpers.js';

let execToken;
let contentToken;
let commsToken;
let studentToken;

before(async () => {
  await resetAndSeed();

  execToken = await loginAs('exec@clubflow.test', 'exec-demo');
  contentToken = await loginAs('int-content@clubflow.test', 'int-content-demo');
  commsToken = await loginAs('int-comms@clubflow.test', 'int-comms-demo');
  studentToken = await loginAs('studenta@clubflow.test', 'studenta-demo');

  assert.ok(execToken);
  assert.ok(contentToken);
  assert.ok(commsToken);
  assert.ok(studentToken);
});

beforeEach(async () => {
  await resetAndSeed();
});

after(async () => {
  await closeDb();
});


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

  assert.equal(assignments.length, 6);
  assert.ok(assignments.every((item) => item.status === 'proposed'));

  response = await api()
    .post('/api/schedule/confirm')
    .set('Authorization', `Bearer ${execToken}`)
    .send({});

  assert.equal(response.status, 200);
  assert.equal(response.body.schedule.status, 'confirmed');

  return assignments;
}

describe('C10 — Interviewer assigned interviews', () => {
  it('should return only interviews assigned to the signed-in interviewer', async () => {
    const assignments = await prepareConfirmedSchedule();

    const contentResponse = await api()
      .get('/api/interviews/mine')
      .set('Authorization', `Bearer ${contentToken}`);

    assert.equal(contentResponse.status, 200);
    assert.equal(contentResponse.body.scheduleConfirmed, true);
    assert.ok(Array.isArray(contentResponse.body.interviews));

    const contentIds = contentResponse.body.interviews
      .map((interview) => interview.applicationId)
      .sort();

    const expectedContentIds = assignments
      .filter((item) => item.interviewerId === 'u-int-content')
      .map((item) => item.applicationId)
      .sort();

    assert.deepEqual(contentIds, expectedContentIds);

    const commsResponse = await api()
      .get('/api/interviews/mine')
      .set('Authorization', `Bearer ${commsToken}`);

    assert.equal(commsResponse.status, 200);

    const commsIds = commsResponse.body.interviews
      .map((interview) => interview.applicationId)
      .sort();

    const expectedCommsIds = assignments
      .filter((item) => item.interviewerId === 'u-int-comms')
      .map((item) => item.applicationId)
      .sort();

    assert.deepEqual(commsIds, expectedCommsIds);

    for (const interview of contentResponse.body.interviews) {
      assert.equal('internalNote' in interview, false);
    }
  });
});

describe('R8 — Interview assessment submission', () => {
  it('should reject assessment submission before schedule confirmation', async () => {
    const response = await api()
      .post('/api/interviews/any-interview-id/assessment')
      .set('Authorization', `Bearer ${contentToken}`)
      .send({
        recommendation: 'recommend',
        score: 8,
        feedback: 'Good communication and technical knowledge.'
      });

    assert.equal(response.status, 409);
    assert.equal(response.body.code, 'SCHEDULE_NOT_CONFIRMED');
  });

  it('should allow only the assigned interviewer to submit an assessment', async () => {
    const assignments = await prepareConfirmedSchedule();

    const contentAssignment = assignments.find(
      (item) => item.interviewerId === 'u-int-content'
    );

    assert.ok(contentAssignment);

    const response = await api()
      .post(`/api/interviews/${contentAssignment.id}/assessment`)
      .set('Authorization', `Bearer ${commsToken}`)
      .send({
        recommendation: 'recommend',
        score: 8,
        feedback: 'Good communication and technical knowledge.'
      });

    assert.equal(response.status, 403);
  });

  it('should allow an assigned interviewer to submit only one assessment', async () => {
    const assignments = await prepareConfirmedSchedule();

    const contentAssignment = assignments.find(
      (item) => item.interviewerId === 'u-int-content'
    );

    assert.ok(contentAssignment);

    const assessment = {
      recommendation: 'recommend',
      score: 8,
      feedback: 'Good communication and technical knowledge.'
    };

    const firstResponse = await api()
      .post(`/api/interviews/${contentAssignment.id}/assessment`)
      .set('Authorization', `Bearer ${contentToken}`)
      .send(assessment);

    assert.equal(firstResponse.status, 201);

    const secondResponse = await api()
      .post(`/api/interviews/${contentAssignment.id}/assessment`)
      .set('Authorization', `Bearer ${contentToken}`)
      .send(assessment);

    assert.equal(secondResponse.status, 409);
    assert.equal(secondResponse.body.code, 'ASSESSMENT_ALREADY_SUBMITTED');
  });

  it('should reject an invalid assessment score', async () => {
    const assignments = await prepareConfirmedSchedule();

    const assignment = assignments.find(
        (item) => item.interviewerId === 'u-int-content'
    );

    const response = await api()
        .post(`/api/interviews/${assignment.id}/assessment`)
        .set('Authorization', `Bearer ${contentToken}`)
        .send({
        recommendation: 'recommend',
        score: 11,
        feedback: 'Good communication.'
        });

    assert.equal(response.status, 400);
    assert.equal(response.body.code, 'VALIDATION_ERROR');
    });

    it('should reject blank assessment feedback', async () => {
    const assignments = await prepareConfirmedSchedule();

    const assignment = assignments.find(
        (item) => item.interviewerId === 'u-int-content'
    );

    const response = await api()
        .post(`/api/interviews/${assignment.id}/assessment`)
        .set('Authorization', `Bearer ${contentToken}`)
        .send({
        recommendation: 'recommend',
        score: 8,
        feedback: '   '
        });

    assert.equal(response.status, 400);
    assert.equal(response.body.code, 'VALIDATION_ERROR');
  });
});

describe('C11 — Executive results management', () => {
  async function publishAllResults() {
    await prepareConfirmedSchedule();

    for (const applicationId of [
        'A01', 'A02', 'A03', 'A04', 'A05', 'A06'
    ]) {
        const response = await api()
        .patch(`/api/results/${applicationId}`)
        .set('Authorization', `Bearer ${execToken}`)
        .send({ finalResult: 'pass' });

        assert.equal(response.status, 200);
    }

    return api()
        .post('/api/results/publish')
        .set('Authorization', `Bearer ${execToken}`)
        .send({});
  }  
  
  it('should return the initial pending results after schedule confirmation', async () => {
    await prepareConfirmedSchedule();

    const response = await api()
      .get('/api/results')
      .set('Authorization', `Bearer ${execToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.scheduleConfirmed, true);
    assert.equal(response.body.resultsPublished, false);
    assert.equal(response.body.summary.totalEligible, 6);
    assert.equal(response.body.summary.pendingCount, 6);
    assert.equal(response.body.summary.passCount, 0);
    assert.equal(response.body.summary.failCount, 0);
    assert.equal(response.body.items.length, 6);
  });

  it('should update the final result of one application', async () => {
    await prepareConfirmedSchedule();

    const response = await api()
      .patch('/api/results/A01')
      .set('Authorization', `Bearer ${execToken}`)
      .send({
        finalResult: 'pass',
        decisionNote: 'Strong interview performance.'
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.item.applicationId, 'A01');
    assert.equal(response.body.item.finalResult, 'pass');
    assert.equal(response.body.summary.passCount, 1);
    assert.equal(response.body.summary.pendingCount, 5);
  });

  it('should reject publishing while pending results remain', async () => {
    await prepareConfirmedSchedule();

    const response = await api()
      .post('/api/results/publish')
      .set('Authorization', `Bearer ${execToken}`)
      .send({});

    assert.equal(response.status, 409);
    assert.equal(response.body.code, 'PENDING_RESULTS');
  });

  it('should publish results and create notifications', async () => {
  const response = await publishAllResults();

  assert.equal(response.status, 200);
  assert.equal(response.body.resultsPublished, true);
  assert.equal(response.body.notifiedCount, 6);
  assert.ok(response.body.publishedAt);
});

it('should return only the signed-in applicant notifications', async () => {
  await publishAllResults();

  const response = await api()
    .get('/api/notifications')
    .set('Authorization', `Bearer ${studentToken}`);

  assert.equal(response.status, 200);
  assert.equal(response.body.unreadCount, 2);
  assert.equal(response.body.notifications.length, 2);

  const applicationIds = response.body.notifications
    .map((notification) => notification.applicationId)
    .sort();

  assert.deepEqual(applicationIds, ['A01', 'A02']);
});

  it('should allow an applicant to mark their notification as read', async () => {
    await publishAllResults();

    const listResponse = await api()
        .get('/api/notifications')
        .set('Authorization', `Bearer ${studentToken}`);

    const notificationId = listResponse.body.notifications[0].id;

    const readResponse = await api()
        .patch(`/api/notifications/${notificationId}/read`)
        .set('Authorization', `Bearer ${studentToken}`);

    assert.equal(readResponse.status, 200);
    assert.equal(readResponse.body.notification.isRead, true);

    const updatedList = await api()
        .get('/api/notifications')
        .set('Authorization', `Bearer ${studentToken}`);

    assert.equal(updatedList.body.unreadCount, 1);
  });
});


