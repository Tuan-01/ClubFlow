
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { api, resetAndSeed, closeDb, loginAs } from './helpers.js';

let execToken;

before(async () => {
  await resetAndSeed();
  execToken = await loginAs('exec@clubflow.test', 'exec-demo');
  assert.ok(execToken, 'Executive login should return a token');
});

after(async () => {
  await closeDb();
});

describe('04 — Scheduling & R5', () => {
  beforeEach(async () => {
    await resetAndSeed();
  });

  describe('R5 — Schedule generation rules', () => {
    it('should schedule only shortlisted applications', async () => {
      const auth = { Authorization: `Bearer ${execToken}` };

      // Arrange: shortlist A01 and A02.
      const a01 = await api()
        .patch('/api/applications/A01/decision')
        .set(auth)
        .send({ decision: 'shortlisted' });

      const a02 = await api()
        .patch('/api/applications/A02/decision')
        .set(auth)
        .send({ decision: 'shortlisted' });

      // Arrange: reject A07.
      const a07 = await api()
        .patch('/api/applications/A07/decision')
        .set(auth)
        .send({ decision: 'rejected' });

      assert.equal(a01.status, 200);
      assert.equal(a02.status, 200);
      assert.equal(a07.status, 200);

      // Close campaign before generating the schedule.
      const closeCampaign = await api()
        .post('/api/campaign/close')
        .set(auth)
        .send({});

      assert.equal(closeCampaign.status, 200);

      // Act: generate the schedule.
      const response = await api()
        .post('/api/schedule/generate')
        .set(auth)
        .send({
          date: '2026-12-07',
          windowStart: '09:00',
          windowEnd: '12:00',
          slotDurationMinutes: 20
        });
        
      // Assert: schedule generation succeeds.
      assert.equal(response.status, 200);

      const assignments = response.body.schedule.assignments;
      const applicationIds = assignments.map(
        (assignment) => assignment.applicationId
      );

      // Only A01–A06 should be included.
      assert.deepEqual(
        applicationIds.sort(),
        ['A01', 'A02', 'A03', 'A04', 'A05', 'A06']
      );

      assert.equal(
        response.body.schedule.summary.totalShortlisted,
        6
      );

      // Rejected applications must not appear.
      assert.ok(!applicationIds.includes('A07'));
      assert.ok(!applicationIds.includes('A08'));
    });

    it('should reject saving when no schedule has been generated', async () => {
      const response = await api()
      .put('/api/schedule')
      .set({ Authorization: `Bearer ${execToken}` })
      .send({ assignments: [] });

      assert.equal(response.status, 409);
    });

    it('should reject exporting when no schedule has been generated', async () => {
      const response = await api()
      .get('/api/schedule/export')
      .set({ Authorization: `Bearer ${execToken}` });

      assert.equal(response.status, 409);
    });
  });
  it('should return the initial schedule state', async () => {
    const response = await api()
      .get('/api/schedule')
      .set({ Authorization: `Bearer ${execToken}` });

    assert.equal(response.status, 200);

    const schedule = response.body.schedule;

    assert.ok(schedule, 'Response should contain schedule');
    assert.equal(schedule.status, 'not_generated');
    assert.equal(schedule.isReadOnly, false);
    assert.equal(schedule.savedAt, null);
    assert.equal(schedule.confirmedAt, null);

    assert.deepEqual(schedule.parameters, {
      date: '2026-12-07',
      windowStart: '09:00',
      windowEnd: '12:00',
      slotDurationMinutes: 20
    });

    assert.deepEqual(schedule.summary, {
      totalShortlisted: 4,
      scheduledCount: 0,
      proposedCount: 0,
      unassignedCount: 0,
      conflictCount: 0
    });

    assert.deepEqual(schedule.conflicts, []);
    assert.deepEqual(schedule.assignments, []);
  });
});

describe('R6 — Recheck overlap on edit', () => {
  beforeEach(async () => {
    await resetAndSeed();
  });

  it('should return 404 when editing a non-existent assignment', async () => {
    const response = await api()
      .patch('/api/schedule/assignments/non-existent')
      .set({ Authorization: `Bearer ${execToken}` })
      .send({
        startTime: '09:00',
        endTime: '09:20',
        interviewerId: 'u-int-content',
        roomId: 'room-a'
      });

    assert.equal(response.status, 404);
  });

  it('should update an assignment when the new time has no conflict', async () => {
    const auth = { Authorization: `Bearer ${execToken}` };

    // Generate a schedule first.
    const generated = await api()
      .post('/api/schedule/generate')
      .set(auth)
      .send({
        date: '2026-12-07',
        windowStart: '09:00',
        windowEnd: '12:00',
        slotDurationMinutes: 20
       });

    assert.equal(generated.status, 200);

    const assignments = generated.body.schedule.assignments;
    const target = assignments.find(
      (assignment) => assignment.status === 'proposed'
    );

    assert.ok(target, 'There should be a proposed assignment');

    // Move the assignment to another available time.
    const response = await api()
    .patch(`/api/schedule/assignments/${target.id}`)
      .set(auth)
      .send({
        startTime: '11:40',
        endTime: '12:00',
        interviewerId: target.interviewerId,
        roomId: target.roomId
      });

    assert.equal(response.status, 200);
  });

  it('should reject editing an assignment with invalid time range', async () => {
    const auth = { Authorization: `Bearer ${execToken}` };

    const generated = await api()
      .post('/api/schedule/generate')
      .set(auth)
      .send({
        date: '2026-12-07',
        windowStart: '09:00',
        windowEnd: '12:00',
        slotDurationMinutes: 20
      });

    assert.equal(generated.status, 200);

    const target = generated.body.schedule.assignments.find(
      (assignment) => assignment.status === 'proposed'
    );

    assert.ok(target);

    const response = await api()
      .patch(`/api/schedule/assignments/${target.id}`)
      .set(auth)
      .send({
      startTime: '10:00',
      endTime: '09:00',
      interviewerId: target.interviewerId,
      roomId: target.roomId
    });

    assert.equal(response.status, 400);
  });

  it('should mark A01 and A02 as conflict when edited into the same time slot', async () => {
    const auth = { Authorization: `Bearer ${execToken}` };

    // Arrange: shortlist A01 and A02.
    for (const id of ['A01', 'A02']) {
      const response = await api()
        .patch(`/api/applications/${id}/decision`)
        .set(auth)
        .send({ decision: 'shortlisted' });

      assert.equal(response.status, 200);
    }

      // Generate draft schedule.
      const generated = await api()
        .post('/api/schedule/generate')
        .set(auth)
        .send({
          date: '2026-12-07',
          windowStart: '09:00',
          windowEnd: '12:00',
          slotDurationMinutes: 20
        });

      assert.equal(generated.status, 200);

      const assignments = generated.body.schedule.assignments;

      const a01 = assignments.find((item) => item.applicationId === 'A01');
      const a02 = assignments.find((item) => item.applicationId === 'A02');

      assert.ok(a01);
      assert.ok(a02);

      // Move A01 to 09:00-09:20.
      const editA01 = await api()
        .patch(`/api/schedule/assignments/${a01.id}`)
        .set(auth)
        .send({
          startTime: '09:00',
          endTime: '09:20',
          interviewerId: 'u-int-content',
          roomId: 'room-a'
        });

      assert.equal(editA01.status, 200);

      // Move A02 to the same time, with a different interviewer and room.
      const editA02 = await api()
        .patch(`/api/schedule/assignments/${a02.id}`)
        .set(auth)
        .send({
          startTime: '09:00',
          endTime: '09:20',
          interviewerId: 'u-int-comms',
          roomId: 'room-b'
        });

      assert.equal(editA02.status, 200);

      // Verify both assignments are marked as conflict.
      const response = await api()
        .get('/api/schedule')
        .set(auth);

      assert.equal(response.status, 200);

      const updatedAssignments = response.body.schedule.assignments;

      const updatedA01 = updatedAssignments.find(
        (item) => item.applicationId === 'A01'
      );

      const updatedA02 = updatedAssignments.find(
        (item) => item.applicationId === 'A02'
      );

      assert.equal(updatedA01.status, 'conflict');
      assert.equal(updatedA02.status, 'conflict');

      assert.ok(
        updatedA01.conflictWith.includes(a02.id) ||
        updatedA01.reason.includes('A02')
      );

      assert.ok(
        updatedA02.conflictWith.includes(a01.id) ||
        updatedA02.reason.includes('A01')
      );

      assert.ok(updatedA01.reason.includes('09:00-09:20'));
      assert.ok(updatedA02.reason.includes('09:00-09:20'));
    });
});


describe('R7 — Confirmation conditions and lock', () => {
  beforeEach(async () => {
  await resetAndSeed();
  });

  it('should reject confirmation when campaign is not closed', async () => {
    const response = await api()
      .post('/api/schedule/confirm')
      .set({ Authorization: `Bearer ${execToken}` })
      .send({});

    assert.equal(response.status, 409);
    assert.equal(response.body.code, 'CAMPAIGN_NOT_CLOSED');
  });

  it('should reject confirmation when submitted applications remain', async () => {
    const auth = { Authorization: `Bearer ${execToken}` };

    // Close campaign while A07 is still submitted.
    const close = await api()
      .post('/api/campaign/close')
      .set(auth)
      .send({});

    assert.equal(close.status, 200);

    const response = await api()
      .post('/api/schedule/confirm')
      .set(auth)
      .send({});

    assert.equal(response.status, 409);
    assert.equal(response.body.code, 'PENDING_SCREENING');
    assert.match(response.body.message, /A07/);
  });

  it('should reject confirmation when schedule has unassigned applications', async () => {
    const auth = { Authorization: `Bearer ${execToken}` };

    for (const id of ['A01', 'A02']) {
      const response = await api()
        .patch(`/api/applications/${id}/decision`)
        .set(auth)
        .send({ decision: 'shortlisted' });

      assert.equal(response.status, 200);
    }

    // Close campaign and reject the remaining submitted application.
    const decision = await api()
    .patch('/api/applications/A07/decision')
    .set(auth)
    .send({ decision: 'rejected' });

    await api().post('/api/campaign/close')
      .set(auth).send({});

    // Generate the draft schedule.
    const generated = await api()
      .post('/api/schedule/generate')
      .set(auth)
      .send({
        date: '2026-12-07',
        windowStart: '09:00',
        windowEnd: '09:20',
        slotDurationMinutes: 20
      });

    assert.equal(generated.status, 200);

    const response = await api()
      .post('/api/schedule/confirm')
      .set(auth)
      .send({});

    assert.equal(response.status, 409);
    assert.equal(response.body.code, 'SCHEDULE_INCOMPLETE');
  });

  it('should confirm a valid schedule and make it read-only', async () => {
    const auth = { Authorization: `Bearer ${execToken}` };
    
    // Screen A01 and A02 so only A07 remains pending.
    for (const id of ['A01', 'A02']) {
      const response = await api()
        .patch(`/api/applications/${id}/decision`)
        .set(auth)
        .send({ decision: 'shortlisted' });

      assert.equal(response.status, 200);
    }

    // Resolve the remaining submitted application.
    const decision = await api()
      .patch('/api/applications/A07/decision')
      .set(auth)
      .send({ decision: 'rejected' });

    assert.equal(decision.status, 200);

    // Close campaign before confirmation.
    const close = await api()
      .post('/api/campaign/close')
      .set(auth)
      .send({});

    assert.equal(close.status, 200);

    // Generate a schedule for all shortlisted applications.
    const generated = await api()
      .post('/api/schedule/generate')
      .set(auth)
      .send({
        date: '2026-12-07',
        windowStart: '09:00',
        windowEnd: '12:00',
        slotDurationMinutes: 20
      });

    assert.equal(generated.status, 200);

    // Confirm the schedule.
    const confirmed = await api()
      .post('/api/schedule/confirm')
      .set(auth)
      .send({});

    assert.equal(confirmed.status, 200);
    assert.equal(confirmed.body.schedule.status, 'confirmed');
    assert.equal(confirmed.body.schedule.isReadOnly, true);
  });
});
