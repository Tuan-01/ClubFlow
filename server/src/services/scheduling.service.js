/**
 * Interview scheduling & confirmation service (Owner: Tuân - 24127579).
 */
import { randomUUID } from 'node:crypto';
import { pool, withTransaction } from '../db/pool.js';
import { AppError } from '../middleware/errorHandler.js';
import { DEFAULT_CAMPAIGN_ID } from './campaigns.service.js';
import {
  generateTimeSlots,
  isAvailable,
  isValidSlotDuration,
  slotsOverlap
} from '../utils/scheduleEngine.js';


export async function getSchedule() {
  const { rows } = await pool.query(
    `SELECT *
       FROM schedules
      WHERE campaign_id = $1`,
    [DEFAULT_CAMPAIGN_ID]
  );

  const schedule = rows[0];

  if (!schedule) {
    throw new AppError(404, 'NOT_FOUND', 'Schedule was not found.');
  }

  const parameters = {
    date: schedule.interview_date,
    windowStart: schedule.window_start,
    windowEnd: schedule.window_end,
    slotDurationMinutes: schedule.slot_duration_minutes
  };

  const { rows: applicationRows } = await pool.query(
    `SELECT
       COUNT(*) FILTER (
         WHERE screening_status = 'shortlisted'
       )::int AS total_shortlisted
     FROM applications
     WHERE campaign_id = $1`,
    [DEFAULT_CAMPAIGN_ID]
  );

  const totalShortlisted = applicationRows[0].total_shortlisted;

  const summary = {
    totalShortlisted,
    scheduledCount: 0,
    proposedCount: 0,
    unassignedCount: 0,
    conflictCount: 0
  };

  const { rows: assignmentRows } = await pool.query(
  `SELECT
      sa.id,
      sa.application_id,
      sa.applicant_id,
      sa.position_id,
      sa.date,
      sa.start_time,
      sa.end_time,
      sa.interviewer_id,
      sa.room_id,
      sa.status,
      sa.reason,
      sa.conflict_with,
      a.full_name AS applicant_name,
      u.name AS interviewer_name,
      r.name AS room_name
    FROM schedule_assignments sa
    JOIN applications a ON a.id = sa.application_id
    LEFT JOIN users u ON u.id = sa.interviewer_id
    LEFT JOIN rooms r ON r.id = sa.room_id
    WHERE sa.campaign_id = $1
    ORDER BY sa.date, sa.start_time, sa.id`,
    [DEFAULT_CAMPAIGN_ID]
  );

  const assignments = assignmentRows.map((row) => ({
    id: row.id,
    applicationId: row.application_id,
    applicantId: row.applicant_id,
    applicantName: row.applicant_name,
    positionId: row.position_id,
    date: row.date,
    startTime: row.start_time,
    endTime: row.end_time,
    interviewerId: row.interviewer_id,
    interviewerName: row.interviewer_name,
    roomId: row.room_id,
    roomName: row.room_name,
    status: row.status,
    reason: row.reason ?? '',
    conflictWith: row.conflict_with
  }));

  return {
    schedule: {
      campaignId: schedule.campaign_id,
      status: schedule.status,
      isReadOnly: schedule.status === 'confirmed',
      savedAt: schedule.saved_at,
      confirmedAt: schedule.confirmed_at,
      parameters,
      summary,
      conflicts: [],
      assignments
    }
  };
}

export async function generateSchedule({
  date,
  windowStart,
  windowEnd,
  slotDurationMinutes
}) {
  // 1. Validate input.
  if (
    !date ||
    !windowStart ||
    !windowEnd ||
    !isValidSlotDuration(slotDurationMinutes)
  ) {
    throw new AppError(
      400,
      'INVALID_PARAMETERS',
      'Invalid schedule parameters.'
    );
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !generateTimeSlots(windowStart, windowEnd, slotDurationMinutes).length
  ) {
    throw new AppError(
      400,
      'INVALID_PARAMETERS',
      'Invalid date or interview time window.'
    );
  }

  // 2. Check the current schedule.
  const { rows: scheduleRows } = await pool.query(
    `SELECT *
       FROM schedules
      WHERE campaign_id = $1`,
    [DEFAULT_CAMPAIGN_ID]
  );

  const schedule = scheduleRows[0];

  if (!schedule) {
    throw new AppError(404, 'NOT_FOUND', 'Schedule was not found.');
  }

  if (schedule.status === 'confirmed') {
    throw new AppError(
      409,
      'SCHEDULE_CONFIRMED',
      'The confirmed schedule cannot be changed.'
    );
  }

  // 3. Get shortlisted applications.
  const { rows: applications } = await pool.query(
    `SELECT id, applicant_id, position_id, availability_slots
       FROM applications
      WHERE campaign_id = $1
        AND screening_status = 'shortlisted'
      ORDER BY id`,
    [DEFAULT_CAMPAIGN_ID]
  );

  // 4. Get interview setup.
  const { rows: setupRows } = await pool.query(
    `SELECT slot_duration_minutes, selected_room_ids, available_slots
       FROM interview_setups
      WHERE campaign_id = $1`,
    [DEFAULT_CAMPAIGN_ID]
  );

  const setup = setupRows[0];

  if (!setup) {
    throw new AppError(
      409,
      'INTERVIEW_SETUP_NOT_FOUND',
      'Interview setup has not been configured.'
    );
  }

  // 5. Get interviewers.
  const { rows: interviewers } = await pool.query(
    `SELECT
        ip.user_id,
        ip.position_ids,
        ip.available_slots,
        u.name AS interviewer_name
       FROM interviewer_profiles ip
       LEFT JOIN users u ON u.id = ip.user_id
      WHERE ip.campaign_id = $1`,
    [DEFAULT_CAMPAIGN_ID]
  );

  // 6. Get available rooms.
  const { rows: rooms } = await pool.query(
    `SELECT id, name
       FROM rooms
      WHERE id = ANY($1)`,
    [setup.selected_room_ids]
  );

    // 7. Generate possible time slots.
  const timeSlots = generateTimeSlots(
    windowStart,
    windowEnd,
    slotDurationMinutes
  ).filter((slot) =>
    setup.available_slots.includes(
      `${slot.startTime}-${slot.endTime}`
    )
  );

  // 8. Prepare assignment lists.
  const assignments = [];

  // Track occupied time slots.
  const occupiedApplicants = [];
  const occupiedInterviewers = [];
  const occupiedRooms = [];

  
  // 9. Assign each shortlisted application.
  for (const application of applications) {
    const eligibleInterviewers = interviewers.filter((interviewer) =>
      interviewer.position_ids.includes(application.position_id)
    );

    let assigned = false;
    let reason = 'No suitable time slot is available.';

    for (const slot of timeSlots) {
      if (!isAvailable(
        application.availability_slots,
        slot.startTime,
        slot.endTime
      )) {
        continue;
      }

      const applicantBusy = occupiedApplicants.some((item) =>
        item.applicantId === application.applicant_id &&
        slotsOverlap(
          item.startTime,
          item.endTime,
          slot.startTime,
          slot.endTime
        )
      );

      if (applicantBusy) continue;

      for (const interviewer of eligibleInterviewers) {
        if (!isAvailable(
          interviewer.available_slots,
          slot.startTime,
          slot.endTime
        )) {
          continue;
        }

        const interviewerBusy = occupiedInterviewers.some((item) =>
          item.interviewerId === interviewer.user_id &&
          slotsOverlap(
            item.startTime,
            item.endTime,
            slot.startTime,
            slot.endTime
          )
        );

        if (interviewerBusy) continue;

        for (const room of rooms) {
          const roomBusy = occupiedRooms.some((item) =>
            item.roomId === room.id &&
            slotsOverlap(
              item.startTime,
              item.endTime,
              slot.startTime,
              slot.endTime
            )
          );

          if (roomBusy) continue;

          assignments.push({
            applicationId: application.id,
            applicantId: application.applicant_id,
            positionId: application.position_id,
            date,
            startTime: slot.startTime,
            endTime: slot.endTime,
            interviewerId: interviewer.user_id,
            roomId: room.id,
            status: 'proposed',
            reason: null
          });

          occupiedApplicants.push({
            applicantId: application.applicant_id,
            startTime: slot.startTime,
            endTime: slot.endTime
          });

          occupiedInterviewers.push({
            interviewerId: interviewer.user_id,
            startTime: slot.startTime,
            endTime: slot.endTime
          });

          occupiedRooms.push({
            roomId: room.id,
            startTime: slot.startTime,
            endTime: slot.endTime
          });

          assigned = true;
          break;
        }

        if (assigned) break;
      }

      if (assigned) break;
    }

    // Mark application as unassigned when no slot is available.
    if (!assigned) {
      assignments.push({
        applicationId: application.id,
        applicantId: application.applicant_id,
        positionId: application.position_id,
        date,
        startTime: null,
        endTime: null,
        interviewerId: null,
        roomId: null,
        status: 'unassigned',
        reason
      });
    }
  }

  // 10. Save generated schedule using a transaction.
  await withTransaction(async (client) => {
    await client.query(
      `DELETE FROM schedule_assignments
        WHERE campaign_id = $1`,
      [DEFAULT_CAMPAIGN_ID]
    );

    for (const assignment of assignments) {
      
    await client.query(
     `INSERT INTO schedule_assignments (
        id,
        campaign_id,
        application_id,
        applicant_id,
        position_id,
        date,
        start_time,
        end_time,
        interviewer_id,
        room_id,
        status,
        reason
      )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          randomUUID(),
          DEFAULT_CAMPAIGN_ID,
          assignment.applicationId,
          assignment.applicantId,
          assignment.positionId,
          assignment.date,
          assignment.startTime,
          assignment.endTime,
          assignment.interviewerId,
          assignment.roomId,
          assignment.status,
          assignment.reason ?? ''
        ]
      );

    }

    await client.query(
      `UPDATE schedules
      SET status = 'draft',
      saved_at = NULL,
      confirmed_at = NULL,
      interview_date = $2,
      window_start = $3,
      window_end = $4,
      slot_duration_minutes = $5
    WHERE campaign_id = $1`,
      [
        DEFAULT_CAMPAIGN_ID,
        date,
        windowStart,
        windowEnd,
        slotDurationMinutes
      ]
    );
  });

  // 11. Return the generated schedule.
  return await getSchedule();

}

export async function saveSchedule() {
  // 1. Check whether a schedule has been generated.
  const { rows } = await pool.query(
    `SELECT status
     FROM schedules
     WHERE campaign_id = $1`,
    [DEFAULT_CAMPAIGN_ID]
  );

  // 2. Reject saving if no schedule exists yet.
  if (!rows.length || rows[0].status === 'not_generated') {
    throw new AppError(
      409,
      'SCHEDULE_NOT_GENERATED',
      'Generate a schedule before saving.'
    );
  }

  // 3. Update the save timestamp.
  await pool.query(
    `UPDATE schedules
     SET saved_at = NOW()
     WHERE campaign_id = $1`,
    [DEFAULT_CAMPAIGN_ID]
  );

  // 4. Return the updated schedule.
  return await getSchedule();
}



export async function exportSchedule() {
  // 1. Check schedule status.
  const { rows } = await pool.query(
    `SELECT status
     FROM schedules
     WHERE campaign_id = $1`,
    [DEFAULT_CAMPAIGN_ID]
  );

  // 2. Reject if schedule has not been generated.
  if (!rows.length || rows[0].status === 'not_generated') {
    throw new AppError(
      409,
      'SCHEDULE_NOT_GENERATED',
      'Generate a schedule before exporting.'
    );
  }

  // 3. Fetch assignments.
  const { rows: assignments } = await pool.query(
    `SELECT
       sa.id,
       sa.application_id AS "applicationId",
       sa.applicant_id AS "applicantId",
       u.name AS "applicantName",
       p.title AS "positionName",
       sa.date,
       sa.start_time AS "startTime",
       sa.end_time AS "endTime",
       sa.interviewer_id AS "interviewerId",
       sa.room_id AS "roomId",
       sa.status,
       sa.reason
     FROM schedule_assignments sa
     LEFT JOIN users u ON u.id = sa.applicant_id
     LEFT JOIN positions p ON p.id = sa.position_id
     WHERE sa.campaign_id = $1
     ORDER BY sa.date, sa.start_time`,
    [DEFAULT_CAMPAIGN_ID]
  );

  return { assignments };
}




