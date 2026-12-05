
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { api, resetAndSeed, closeDb, loginAs } from './helpers.js';

describe('04 — Scheduling & R5', () => {
  let execToken;

  before(async () => {
    await resetAndSeed();
    execToken = await loginAs('exec@clubflow.test', 'exec-demo');
    assert.ok(execToken, 'Executive login should return a token');
  });

  beforeEach(async () => {
    await resetAndSeed();
  });

  after(async () => {
    await closeDb();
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
