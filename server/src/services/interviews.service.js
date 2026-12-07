/**
 * Interviews, assessments, results & notifications service (Owner: Thọ - 23127487).
 */
import { pool } from '../db/pool.js';
import { DEFAULT_CAMPAIGN_ID } from './campaigns.service.js';
import { randomUUID } from 'node:crypto';
import { AppError } from '../middleware/errorHandler.js';

export async function getMyInterviews(interviewerId) {
  const scheduleResult = await pool.query(
    `SELECT status
     FROM schedules
     WHERE campaign_id = $1`,
    [DEFAULT_CAMPAIGN_ID]
  );

  const scheduleConfirmed =
    scheduleResult.rows[0]?.status === 'confirmed';

  if (!scheduleConfirmed) {
    return {
      scheduleConfirmed: false,
      interviews: []
    };
  }

  const result = await pool.query(
    `SELECT
       sa.id AS id,
       a.id AS "applicationId",
       a.full_name AS "applicantName",
       a.student_id AS "studentId",
       a.position_id AS "positionId",
       p.title AS "positionTitle",
       p.department AS department,
       sa.date AS date,
       sa.start_time AS "startTime",
       sa.end_time AS "endTime",
       r.name AS "roomName",
       assessment.recommendation AS "assessmentRecommendation",
       assessment.score AS "assessmentScore",
       assessment.feedback AS "assessmentFeedback",
       assessment.submitted_at AS "assessmentSubmittedAt"
     FROM schedule_assignments sa
     JOIN applications a ON a.id = sa.application_id
     JOIN positions p ON p.id = a.position_id
     LEFT JOIN rooms r ON r.id = sa.room_id
     LEFT JOIN assessments assessment ON assessment.interview_id = sa.id
     WHERE sa.campaign_id = $1
       AND sa.interviewer_id = $2
       AND sa.status = 'proposed'
     ORDER BY sa.date, sa.start_time`,
    [DEFAULT_CAMPAIGN_ID, interviewerId]
  );

  const interviews = result.rows.map((row) => ({
    id: row.id,
    applicationId: row.applicationId,
    applicantName: row.applicantName,
    studentId: row.studentId,
    positionId: row.positionId,
    positionTitle: row.positionTitle,
    department: row.department,
    date: row.date,
    startTime: row.startTime,
    endTime: row.endTime,
    roomName: row.roomName,
    cvUrl: `/api/applications/${row.applicationId}/cv`,
    assessment: row.assessmentRecommendation
      ? {
          recommendation: row.assessmentRecommendation,
          score: row.assessmentScore,
          feedback: row.assessmentFeedback,
          submittedAt: row.assessmentSubmittedAt
        }
      : null
  }));

  return {
    scheduleConfirmed: true,
    interviews
  };
}

export async function submitAssessment(interviewId, interviewerId, data) {
  // 1. Check whether the schedule has been confirmed.
  const scheduleResult = await pool.query(
    `SELECT status
     FROM schedules
     WHERE campaign_id = $1`,
    [DEFAULT_CAMPAIGN_ID]
  );

  if (scheduleResult.rows[0]?.status !== 'confirmed') {
    throw new AppError(
      409,
      'SCHEDULE_NOT_CONFIRMED',
      'The interview schedule has not been confirmed.'
    );
  }

  // 2. Find the interview assignment.
  const assignmentResult = await pool.query(
    `SELECT id, application_id, interviewer_id
     FROM schedule_assignments
     WHERE id = $1 AND campaign_id = $2`,
    [interviewId, DEFAULT_CAMPAIGN_ID]
  );

  const assignment = assignmentResult.rows[0];

  if (!assignment) {
    throw new AppError(404, 'NOT_FOUND', 'Interview not found.');
  }

  // 3. Check whether this interviewer owns the assignment.
  if (assignment.interviewer_id !== interviewerId) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'You are not assigned to this interview.'
    );
  }

  // 4. Validate assessment data.
  const { recommendation, score, feedback } = data || {};
  const validRecommendations = [
    'recommend',
    'conditional',
    'not_recommend'
  ];

  const fields = {};

  if (!validRecommendations.includes(recommendation)) {
    fields.recommendation = 'Invalid recommendation.';
  }

  if (!Number.isInteger(score) || score < 1 || score > 10) {
    fields.score = 'Score must be an integer between 1 and 10.';
  }

  if (
    typeof feedback !== 'string' ||
    feedback.trim().length < 1 ||
    feedback.trim().length > 1000
  ) {
    fields.feedback = 'Feedback must contain 1 to 1000 characters.';
  }

  if (Object.keys(fields).length > 0) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Invalid assessment data.',
      fields
    );
  }

  // 5. Prevent duplicate assessment submission.
  const existingResult = await pool.query(
    `SELECT id
     FROM assessments
     WHERE interview_id = $1`,
    [interviewId]
  );

  if (existingResult.rows.length > 0) {
    throw new AppError(
      409,
      'ASSESSMENT_ALREADY_SUBMITTED',
      'An assessment has already been submitted for this interview.'
    );
  }

  // 6. Save assessment.
  const assessmentId = `asm-${assignment.application_id}`;

  try {
    const result = await pool.query(
      `INSERT INTO assessments (
         id,
         interview_id,
         application_id,
         interviewer_id,
         recommendation,
         score,
         feedback
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING
         id,
         interview_id AS "interviewId",
         application_id AS "applicationId",
         interviewer_id AS "interviewerId",
         recommendation,
         score,
         feedback,
         submitted_at AS "submittedAt"`,
      [
        assessmentId,
        interviewId,
        assignment.application_id,
        interviewerId,
        recommendation,
        score,
        feedback.trim()
      ]
    );

    return result.rows[0];
  } catch (error) {
    if (error.code === '23505') {
      throw new AppError(
        409,
        'ASSESSMENT_ALREADY_SUBMITTED',
        'An assessment has already been submitted for this interview.'
      );
    }

    throw error;
  }
}

export async function getResults() {
  const scheduleResult = await pool.query(
    `SELECT status
     FROM schedules
     WHERE campaign_id = $1`,
    [DEFAULT_CAMPAIGN_ID]
  );

  const scheduleConfirmed =
    scheduleResult.rows[0]?.status === 'confirmed';

  const campaignResult = await pool.query(
    `SELECT results_published, results_published_at
     FROM campaigns
     WHERE id = $1`,
    [DEFAULT_CAMPAIGN_ID]
  );

  const campaign = campaignResult.rows[0];

  if (!scheduleConfirmed) {
    return {
      scheduleConfirmed: false,
      resultsPublished: campaign?.results_published ?? false,
      publishedAt: campaign?.results_published_at ?? null,
      summary: {
        totalEligible: 0,
        passCount: 0,
        failCount: 0,
        pendingCount: 0
      },
      items: []
    };
  }

  const result = await pool.query(
    `SELECT
       a.id AS "applicationId",
       a.full_name AS "applicantName",
       a.student_id AS "studentId",
       a.position_id AS "positionId",
       a.position_title AS "positionTitle",
       u.name AS "interviewerName",
       ass.id AS "assessmentId",
       ass.recommendation,
       ass.score,
       ass.feedback,
       ass.submitted_at AS "submittedAt",
       a.final_result AS "finalResult",
       a.decision_note AS "decisionNote"
     FROM applications a
     LEFT JOIN schedule_assignments sa
       ON sa.application_id = a.id
     LEFT JOIN users u
       ON u.id = sa.interviewer_id
     LEFT JOIN assessments ass
       ON ass.application_id = a.id
     WHERE a.campaign_id = $1
       AND a.screening_status = 'shortlisted'
     ORDER BY a.id`,
    [DEFAULT_CAMPAIGN_ID]
  );

  const items = result.rows.map((row) => ({
    applicationId: row.applicationId,
    applicantName: row.applicantName,
    studentId: row.studentId,
    positionId: row.positionId,
    positionTitle: row.positionTitle,
    interviewerName: row.interviewerName,
    assessment: row.assessmentId
      ? {
          id: row.assessmentId,
          recommendation: row.recommendation,
          score: row.score,
          feedback: row.feedback,
          submittedAt: row.submittedAt
        }
      : null,
    finalResult: row.finalResult,
    decisionNote: row.decisionNote
  }));

  const summary = {
    totalEligible: items.length,
    passCount: items.filter((item) => item.finalResult === 'pass').length,
    failCount: items.filter((item) => item.finalResult === 'fail').length,
    pendingCount: items.filter((item) => item.finalResult === 'pending').length
  };

  return {
    scheduleConfirmed: true,
    resultsPublished: campaign?.results_published ?? false,
    publishedAt: campaign?.results_published_at ?? null,
    summary,
    items
  };
}

export async function updateFinalResult(applicationId, data) {
  const { finalResult, decisionNote = '' } = data || {};

  const fields = {};

  if (!['pass', 'fail'].includes(finalResult)) {
    fields.finalResult = 'Result must be pass or fail.';
  }

  if (
    typeof decisionNote !== 'string' ||
    decisionNote.length > 500
  ) {
    fields.decisionNote = 'Decision note must not exceed 500 characters.';
  }

  if (Object.keys(fields).length > 0) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Invalid final result data.',
      fields
    );
  }

  const scheduleConfirmed = await pool.query(
    `SELECT status
     FROM schedules
     WHERE campaign_id = $1`,
    [DEFAULT_CAMPAIGN_ID]
  );

  if (scheduleConfirmed.rows[0]?.status !== 'confirmed') {
    throw new AppError(
      409,
      'SCHEDULE_NOT_CONFIRMED',
      'Confirm the interview schedule before updating results.'
    );
  }

  const campaignResult = await pool.query(
    `SELECT results_published
     FROM campaigns
     WHERE id = $1`,
    [DEFAULT_CAMPAIGN_ID]
  );

  if (campaignResult.rows[0]?.results_published) {
    throw new AppError(
      409,
      'RESULTS_ALREADY_PUBLISHED',
      'Results have already been published.'
    );
  }

  const updateResult = await pool.query(
    `UPDATE applications
     SET final_result = $1,
         decision_note = $2
     WHERE id = $3
       AND campaign_id = $4
       AND screening_status = 'shortlisted'
     RETURNING id AS "applicationId",
               final_result AS "finalResult",
               decision_note AS "decisionNote"`,
    [
      finalResult,
      decisionNote.trim(),
      applicationId,
      DEFAULT_CAMPAIGN_ID
    ]
  );

  if (updateResult.rows.length === 0) {
    throw new AppError(
      404,
      'NOT_FOUND',
      'Eligible application not found.'
    );
  }

  const results = await getResults();

  const item = results.items.find(
    (result) => result.applicationId === applicationId
  );

  return {
    item,
    summary: results.summary
  };
}

export async function publishResults() {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const campaignResult = await client.query(
      `SELECT results_published
       FROM campaigns
       WHERE id = $1
       FOR UPDATE`,
      [DEFAULT_CAMPAIGN_ID]
    );

    const campaign = campaignResult.rows[0];

    if (!campaign) {
      throw new AppError(404, 'NOT_FOUND', 'Campaign not found.');
    }

    if (campaign.results_published) {
      throw new AppError(
        409,
        'RESULTS_ALREADY_PUBLISHED',
        'Results have already been published.'
      );
    }

    const scheduleResult = await client.query(
      `SELECT status
       FROM schedules
       WHERE campaign_id = $1`,
      [DEFAULT_CAMPAIGN_ID]
    );

    if (scheduleResult.rows[0]?.status !== 'confirmed') {
      throw new AppError(
        409,
        'SCHEDULE_NOT_CONFIRMED',
        'Confirm the interview schedule before publishing results.'
      );
    }

    const pendingResult = await client.query(
      `SELECT id
       FROM applications
       WHERE campaign_id = $1
         AND screening_status = 'shortlisted'
         AND final_result = 'pending'
       ORDER BY id`,
      [DEFAULT_CAMPAIGN_ID]
    );

    if (pendingResult.rows.length > 0) {
      const pendingIds = pendingResult.rows.map((row) => row.id).join(', ');
      throw new AppError(
        409,
        'PENDING_RESULTS',
        'Record Pass or Fail for all eligible applications before publishing.',
        { pending: `Pending applications: ${pendingIds}` }
      );
    }

    const publishedResult = await client.query(
      `UPDATE campaigns
       SET results_published = TRUE,
           results_published_at = NOW()
       WHERE id = $1
       RETURNING results_published_at AS "publishedAt"`,
      [DEFAULT_CAMPAIGN_ID]
    );

    const notificationResult = await client.query(
      `INSERT INTO notifications (
         id,
         user_id,
         application_id,
         title,
         message
       )
       SELECT
         'notif-' || a.id,
         a.applicant_id,
         a.id,
         'Final Result Published — ' || a.position_title,
         'Your application ' || a.id || ' for ' || a.position_title || ' resulted in: ' ||
         CASE
           WHEN a.final_result = 'pass' THEN 'Pass.'
           ELSE 'Fail.'
         END
       FROM applications a
       WHERE a.campaign_id = $1
         AND a.screening_status = 'shortlisted'
       RETURNING id`,
      [DEFAULT_CAMPAIGN_ID]
    );

    await client.query(
      `UPDATE applications
       SET result_published_at = NOW()
       WHERE campaign_id = $1
         AND screening_status = 'shortlisted'`,
      [DEFAULT_CAMPAIGN_ID]
    );

    await client.query('COMMIT');

    return {
      resultsPublished: true,
      publishedAt: publishedResult.rows[0].publishedAt,
      notifiedCount: notificationResult.rows.length
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function getNotifications(userId) {
  const result = await pool.query(
    `SELECT
       id,
       application_id AS "applicationId",
       title,
       message,
       CASE
         WHEN application_id IS NOT NULL THEN
           (SELECT final_result
            FROM applications
            WHERE id = notifications.application_id)
         ELSE NULL
       END AS result,
       is_read AS "isRead",
       created_at AS "createdAt"
     FROM notifications
     WHERE user_id = $1
     ORDER BY created_at DESC, id`,
    [userId]
  );

  const notifications = result.rows;

  return {
    unreadCount: notifications.filter(
      (notification) => !notification.isRead
    ).length,
    notifications
  };
}

export async function markNotificationRead(notificationId, userId) {
  const existing = await pool.query(
    `SELECT id, user_id
     FROM notifications
     WHERE id = $1`,
    [notificationId]
  );

  if (existing.rows.length === 0) {
    throw new AppError(
      404,
      'NOT_FOUND',
      'Notification not found.'
    );
  }

  if (existing.rows[0].user_id !== userId) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'You cannot access this notification.'
    );
  }

  const result = await pool.query(
    `UPDATE notifications
     SET is_read = TRUE
     WHERE id = $1
     RETURNING
       id,
       application_id AS "applicationId",
       title,
       message,
       CASE
         WHEN application_id IS NOT NULL THEN
           (SELECT final_result
            FROM applications
            WHERE id = notifications.application_id)
         ELSE NULL
       END AS result,
       is_read AS "isRead",
       created_at AS "createdAt"`,
    [notificationId]
  );

  return {
    notification: result.rows[0]
  };
}