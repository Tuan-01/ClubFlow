import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { pool, withTransaction } from '../db/pool.js';
import { AppError } from '../middleware/errorHandler.js';
import { resolveStoredPdfPath, saveValidatedPdf, validateUploadedPdf } from '../utils/upload.js';
import { DEFAULT_CAMPAIGN_ID, isScheduleConfirmed, isValidDateStr } from './campaigns.service.js';

/**
 * Applications, CV screening & ownership service (Owner: Thọ - 23127487).
 */
export const ALLOWED_APPLICATION_SORT_COLUMNS = Object.freeze({
  submittedAt: 'a.submitted_at',
  applicantName: 'a.full_name',
  positionTitle: 'a.position_title',
  status: 'a.screening_status',
});

const ALLOWED_SORT_ORDERS = Object.freeze({
  asc: 'ASC',
  desc: 'DESC',
});

const CSV_HEADERS = [
  'Application ID',
  'Full Name',
  'Student ID',
  'Email',
  'Phone',
  'Major',
  'Year',
  'Position',
  'Department',
  'Status',
  'Submitted At',
];

function formatTimestamp(ts) {
  if (ts instanceof Date) {
    return ts.toISOString();
  }
  return ts ?? null;
}

function computeApplicationsOpen(campaignRow) {
  if (!campaignRow || campaignRow.status !== 'published') {
    return false;
  }
  if (!isValidDateStr(campaignRow.opening_date) || !isValidDateStr(campaignRow.closing_date)) {
    return false;
  }
  return campaignRow.opening_date <= env.appToday && env.appToday <= campaignRow.closing_date;
}

function buildInterviewSummary(row) {
  if (
    row.schedule_status !== 'confirmed' ||
    !row.assignment_id ||
    row.assignment_status === 'unassigned'
  ) {
    return null;
  }
  return {
    date: row.assignment_date,
    startTime: row.assignment_start_time,
    endTime: row.assignment_end_time,
    roomName: row.room_name ?? null,
    interviewerName: row.interviewer_name ?? null,
  };
}

function serializeApplicantListRow(row) {
  const published = Boolean(row.results_published);
  return {
    id: row.id,
    campaignId: row.campaign_id,
    positionId: row.position_id,
    positionTitle: row.position_title,
    department: row.department,
    submittedAt: formatTimestamp(row.submitted_at),
    screeningStatus: row.screening_status,
    interview: buildInterviewSummary(row),
    finalResult: published ? row.final_result : 'pending',
    resultPublishedAt: published
      ? formatTimestamp(row.result_published_at || row.campaign_results_published_at)
      : null,
  };
}

function serializeExecutiveListRow(row) {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    positionId: row.position_id,
    positionTitle: row.position_title,
    department: row.department,
    fullName: row.full_name,
    studentId: row.student_id,
    email: row.email,
    phone: row.phone,
    major: row.major,
    yearOfStudy: row.year_of_study,
    submittedAt: formatTimestamp(row.submitted_at),
    screeningStatus: row.screening_status,
    internalNote: row.internal_note ?? '',
  };
}

function serializeApplicationDetail(row, { includeInternalNote }) {
  const published = Boolean(row.results_published);
  const view = {
    id: row.id,
    campaignId: row.campaign_id,
    positionId: row.position_id,
    positionTitle: row.position_title,
    department: row.department,
    fullName: row.full_name,
    studentId: row.student_id,
    email: row.email,
    phone: row.phone,
    major: row.major,
    yearOfStudy: row.year_of_study,
    motivationStatement: row.motivation_statement,
    wordCount: row.word_count,
    availabilitySlots: Array.isArray(row.availability_slots) ? row.availability_slots : [],
    cvFileName: row.cv_file_name,
    cvFileSizeBytes: row.cv_file_size_bytes,
    cvUrl: `/api/applications/${row.id}/cv`,
    submittedAt: formatTimestamp(row.submitted_at),
    screeningStatus: row.screening_status,
  };

  if (includeInternalNote) {
    view.internalNote = row.internal_note ?? '';
  }

  view.interview = buildInterviewSummary(row);
  view.finalResult = published ? row.final_result : 'pending';
  view.resultPublishedAt = published
    ? formatTimestamp(row.result_published_at || row.campaign_results_published_at)
    : null;

  return view;
}

function csvEscape(value) {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const APPLICATION_QUERY_KEYS = [
  'search',
  'positionId',
  'status',
  'sortBy',
  'sortOrder',
  'page',
  'pageSize',
];

function assertValidQueryParamTypes(query = {}) {
  const fields = {};
  for (const key of APPLICATION_QUERY_KEYS) {
    const value = query[key];
    if (value !== undefined && typeof value !== 'string') {
      fields[key] = `Query parameter "${key}" must be a string.`;
    }
  }
  if (Object.keys(fields).length > 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid query parameters.', fields);
  }
}

function normalizeStringParam(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function parsePositiveInt(value, fallback) {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return fallback;
  }
  const parsed = Number.parseInt(String(value), 10);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : fallback;
}

function buildFilterQueryParts(query = {}, campaignId) {
  assertValidQueryParamTypes(query);

  const conditions = ['a.campaign_id = $1'];
  const params = [campaignId];

  const search = normalizeStringParam(query.search);
  if (search.length > 0) {
    params.push(`%${search}%`);
    const idx = params.length;
    conditions.push(
      `(a.full_name ILIKE $${idx} OR a.student_id ILIKE $${idx} OR a.email ILIKE $${idx} OR a.id ILIKE $${idx})`
    );
  }

  const positionId = normalizeStringParam(query.positionId);
  if (positionId.length > 0 && positionId !== 'all') {
    params.push(positionId);
    conditions.push(`a.position_id = $${params.length}`);
  }

  const status = normalizeStringParam(query.status);
  if (status.length > 0 && status !== 'all') {
    params.push(status);
    conditions.push(`a.screening_status = $${params.length}`);
  }

  const rawSortBy = normalizeStringParam(query.sortBy);
  const sortColumn = Object.hasOwn(ALLOWED_APPLICATION_SORT_COLUMNS, rawSortBy)
    ? ALLOWED_APPLICATION_SORT_COLUMNS[rawSortBy]
    : ALLOWED_APPLICATION_SORT_COLUMNS.submittedAt;

  const rawSortOrder = normalizeStringParam(query.sortOrder).toLowerCase();
  const sortDirection = Object.hasOwn(ALLOWED_SORT_ORDERS, rawSortOrder)
    ? ALLOWED_SORT_ORDERS[rawSortOrder]
    : ALLOWED_SORT_ORDERS.desc;

  return {
    whereClause: conditions.join(' AND '),
    params,
    orderByClause: `${sortColumn} ${sortDirection}, a.id ASC`,
  };
}

async function findActiveCampaignRow(client = pool) {
  const { rows } = await client.query(
    `SELECT id, status, opening_date, closing_date, results_published, results_published_at
       FROM campaigns
      ORDER BY (id = $1) DESC, id ASC
      LIMIT 1`,
    [DEFAULT_CAMPAIGN_ID]
  );
  return rows[0] || null;
}

export async function computeApplicationStatistics(
  client = pool,
  campaignId = DEFAULT_CAMPAIGN_ID
) {
  const { rows } = await client.query(
    `SELECT
       COUNT(*)::int AS total_applications,
       COUNT(DISTINCT applicant_id)::int AS unique_applicants,
       COUNT(*) FILTER (WHERE screening_status = 'submitted')::int AS pending_review,
       COUNT(*) FILTER (WHERE screening_status = 'shortlisted')::int AS shortlisted,
       COUNT(*) FILTER (WHERE screening_status = 'rejected')::int AS rejected
     FROM applications
     WHERE campaign_id = $1`,
    [campaignId]
  );

  const stats = rows[0] || {};
  return {
    totalApplications: stats.total_applications ?? 0,
    uniqueApplicants: stats.unique_applicants ?? 0,
    pendingReview: stats.pending_review ?? 0,
    shortlisted: stats.shortlisted ?? 0,
    rejected: stats.rejected ?? 0,
  };
}

export async function listMyApplications(user) {
  const campaign = await findActiveCampaignRow(pool);
  if (!campaign) {
    return { applications: [] };
  }

  const { rows } = await pool.query(
    `SELECT
       a.id,
       a.campaign_id,
       a.position_id,
       a.position_title,
       a.department,
       a.submitted_at,
       a.screening_status,
       a.final_result,
       a.result_published_at,
       c.results_published,
       c.results_published_at AS campaign_results_published_at,
       s.status AS schedule_status,
       sa.id AS assignment_id,
       sa.status AS assignment_status,
       sa.date AS assignment_date,
       sa.start_time AS assignment_start_time,
       sa.end_time AS assignment_end_time,
       r.name AS room_name,
       u.name AS interviewer_name
     FROM applications a
     JOIN campaigns c ON c.id = a.campaign_id
     LEFT JOIN schedules s ON s.campaign_id = a.campaign_id
     LEFT JOIN schedule_assignments sa ON sa.application_id = a.id
     LEFT JOIN rooms r ON r.id = sa.room_id
     LEFT JOIN users u ON u.id = sa.interviewer_id
     WHERE a.campaign_id = $1 AND a.applicant_id = $2
     ORDER BY a.submitted_at ASC, a.id ASC`,
    [campaign.id, user.id]
  );

  return {
    applications: rows.map(serializeApplicantListRow),
  };
}

export async function listApplicationsForExecutive(query = {}) {
  assertValidQueryParamTypes(query);

  const page = parsePositiveInt(query.page, 1);
  const pageSize = Math.min(50, Math.max(1, parsePositiveInt(query.pageSize, 10)));

  const campaign = await findActiveCampaignRow(pool);
  if (!campaign) {
    return {
      statistics: {
        totalApplications: 0,
        uniqueApplicants: 0,
        pendingReview: 0,
        shortlisted: 0,
        rejected: 0,
      },
      pagination: { page: 1, pageSize, totalItems: 0, totalPages: 0 },
      applications: [],
    };
  }

  const { whereClause, params, orderByClause } = buildFilterQueryParts(query, campaign.id);
  const offset = (page - 1) * pageSize;

  const [statistics, countResult, listResult] = await Promise.all([
    computeApplicationStatistics(pool, campaign.id),
    pool.query(`SELECT COUNT(*)::int AS total FROM applications a WHERE ${whereClause}`, params),
    pool.query(
      `SELECT
         a.id,
         a.campaign_id,
         a.position_id,
         a.position_title,
         a.department,
         a.full_name,
         a.student_id,
         a.email,
         a.phone,
         a.major,
         a.year_of_study,
         a.submitted_at,
         a.screening_status,
         a.internal_note
       FROM applications a
       WHERE ${whereClause}
       ORDER BY ${orderByClause}
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, pageSize, offset]
    ),
  ]);

  const totalItems = countResult.rows[0]?.total ?? 0;
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / pageSize);

  return {
    statistics,
    pagination: {
      page,
      pageSize,
      totalItems,
      totalPages,
    },
    applications: listResult.rows.map(serializeExecutiveListRow),
  };
}

export async function exportApplicationsCsv(query = {}) {
  assertValidQueryParamTypes(query);

  const campaign = await findActiveCampaignRow(pool);
  const lines = [CSV_HEADERS.map(csvEscape).join(',')];

  if (!campaign) {
    return lines.join('\n');
  }

  const { whereClause, params, orderByClause } = buildFilterQueryParts(query, campaign.id);
  const { rows } = await pool.query(
    `SELECT
       a.id,
       a.full_name,
       a.student_id,
       a.email,
       a.phone,
       a.major,
       a.year_of_study,
       a.position_title,
       a.department,
       a.screening_status,
       a.submitted_at
     FROM applications a
     WHERE ${whereClause}
     ORDER BY ${orderByClause}`,
    params
  );

  for (const row of rows) {
    lines.push(
      [
        row.id,
        row.full_name,
        row.student_id,
        row.email,
        row.phone,
        row.major,
        row.year_of_study,
        row.position_title,
        row.department,
        row.screening_status,
        formatTimestamp(row.submitted_at),
      ]
        .map(csvEscape)
        .join(',')
    );
  }

  return lines.join('\n');
}

async function loadApplicationDetailRow(client, applicationId) {
  const { rows } = await client.query(
    `SELECT
       a.id,
       a.campaign_id,
       a.applicant_id,
       a.position_id,
       a.position_title,
       a.department,
       a.full_name,
       a.student_id,
       a.email,
       a.phone,
       a.major,
       a.year_of_study,
       a.motivation_statement,
       a.word_count,
       a.availability_slots,
       a.cv_file_name,
       a.cv_storage_key,
       a.cv_file_size_bytes,
       a.submitted_at,
       a.screening_status,
       a.internal_note,
       a.final_result,
       a.result_published_at,
       c.results_published,
       c.results_published_at AS campaign_results_published_at,
       s.status AS schedule_status,
       sa.id AS assignment_id,
       sa.status AS assignment_status,
       sa.date AS assignment_date,
       sa.start_time AS assignment_start_time,
       sa.end_time AS assignment_end_time,
       sa.interviewer_id AS assigned_interviewer_id,
       r.name AS room_name,
       u.name AS interviewer_name
     FROM applications a
     JOIN campaigns c ON c.id = a.campaign_id
     LEFT JOIN schedules s ON s.campaign_id = a.campaign_id
     LEFT JOIN schedule_assignments sa ON sa.application_id = a.id
     LEFT JOIN rooms r ON r.id = sa.room_id
     LEFT JOIN users u ON u.id = sa.interviewer_id
     WHERE a.id = $1`,
    [applicationId]
  );
  return rows[0] || null;
}

async function loadAuthorizedApplicationRow(applicationId, user) {
  const row = await loadApplicationDetailRow(pool, applicationId);
  if (!row) {
    throw new AppError(404, 'NOT_FOUND', `Application ${applicationId} was not found.`);
  }

  if (user.role === 'executive') {
    return row;
  }

  if (user.role === 'applicant') {
    if (row.applicant_id !== user.id) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'You do not have permission to access this application.'
      );
    }
    return row;
  }

  if (user.role === 'interviewer') {
    if (row.schedule_status !== 'confirmed' || row.assigned_interviewer_id !== user.id) {
      throw new AppError(403, 'FORBIDDEN', 'You are not assigned to this application.');
    }
    return row;
  }

  throw new AppError(403, 'FORBIDDEN', 'You do not have permission to access this application.');
}

export async function getApplicationById(applicationId, user) {
  const row = await loadAuthorizedApplicationRow(applicationId, user);
  return {
    application: serializeApplicationDetail(row, {
      includeInternalNote: user.role === 'executive',
    }),
  };
}

export async function getApplicationCv(applicationId, user) {
  const row = await loadAuthorizedApplicationRow(applicationId, user);
  const filePath = resolveStoredPdfPath(row.cv_storage_key);

  let buffer;
  try {
    buffer = await fs.readFile(filePath);
  } catch (err) {
    if (err?.code === 'ENOENT') {
      throw new AppError(404, 'NOT_FOUND', 'CV file not found.');
    }
    throw err;
  }

  const safeBaseName = path
    .basename(row.cv_file_name || `${row.id}.pdf`)
    .replace(/["\r\n\\]/g, '_');

  return {
    buffer,
    fileName: safeBaseName || `${row.id}.pdf`,
  };
}

function normalizeAvailabilitySlots(rawSlots) {
  const list = Array.isArray(rawSlots) ? rawSlots : typeof rawSlots === 'string' ? [rawSlots] : [];

  const cleaned = list
    .filter((item) => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);

  return [...new Set(cleaned)];
}

export async function submitApplication(user, rawBody = {}, file) {
  const campaign = await findActiveCampaignRow(pool);
  if (!campaign || !computeApplicationsOpen(campaign)) {
    throw new AppError(409, 'CAMPAIGN_CLOSED', 'Applications are closed for this campaign.');
  }

  const [positionsResult, setupResult] = await Promise.all([
    pool.query('SELECT id, title, department FROM positions WHERE campaign_id = $1', [campaign.id]),
    pool.query('SELECT available_slots FROM interview_setups WHERE campaign_id = $1', [
      campaign.id,
    ]),
  ]);

  const positionsById = new Map(positionsResult.rows.map((p) => [p.id, p]));
  const allowedClubSlots = new Set(
    Array.isArray(setupResult.rows[0]?.available_slots) ? setupResult.rows[0].available_slots : []
  );

  const positionId = normalizeStringParam(rawBody.positionId);
  const fullName = normalizeStringParam(rawBody.fullName);
  const studentId = normalizeStringParam(rawBody.studentId);
  const email = normalizeStringParam(rawBody.email);
  const phone = normalizeStringParam(rawBody.phone);
  const major = normalizeStringParam(rawBody.major);
  const yearRaw = normalizeStringParam(
    typeof rawBody.yearOfStudy === 'number' ? String(rawBody.yearOfStudy) : rawBody.yearOfStudy
  );
  const yearOfStudy = yearRaw.length > 0 ? Number(yearRaw) : Number.NaN;
  const motivationStatement = normalizeStringParam(rawBody.motivationStatement);
  const availabilitySlots = normalizeAvailabilitySlots(rawBody.availabilitySlots);

  const fields = {};

  const position = positionsById.get(positionId);
  if (!position) {
    fields.positionId = 'Select a valid position from the active campaign.';
  }

  if (!fullName || fullName.length > 100) {
    fields.fullName = 'Full name is required (1–100 characters).';
  }

  if (!/^[A-Za-z0-9]{6,15}$/.test(studentId)) {
    fields.studentId = 'Student ID must be 6–15 alphanumeric characters.';
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fields.email = 'Valid email address is required.';
  }

  if (phone.length < 8 || phone.length > 15) {
    fields.phone = 'Phone number must be 8–15 characters.';
  }

  if (!major || major.length > 100) {
    fields.major = 'Major is required (1–100 characters).';
  }

  if (!Number.isInteger(yearOfStudy) || yearOfStudy < 1 || yearOfStudy > 6) {
    fields.yearOfStudy = 'Year of study must be an integer between 1 and 6.';
  }

  const words = motivationStatement ? motivationStatement.split(/\s+/).filter(Boolean) : [];
  if (words.length === 0) {
    fields.motivationStatement = 'Motivation statement is required.';
  } else if (words.length > 300) {
    fields.motivationStatement = 'Motivation statement must not exceed 300 words.';
  }

  if (availabilitySlots.length === 0) {
    fields.availabilitySlots = 'Select at least one interview availability slot.';
  } else if (availabilitySlots.some((slot) => !allowedClubSlots.has(slot))) {
    fields.availabilitySlots = 'Availability slots must be selected from the club interview slots.';
  }

  try {
    validateUploadedPdf(file);
  } catch (err) {
    if (err instanceof AppError && err.status === 413) {
      throw err;
    }
    if (err instanceof AppError && err.fields?.cv) {
      fields.cv = err.fields.cv;
    } else {
      throw err;
    }
  }

  if (Object.keys(fields).length > 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Application validation failed.', fields);
  }

  const createdRow = await withTransaction(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(72403)');

    const existingResult = await client.query(
      `SELECT id
         FROM applications
        WHERE campaign_id = $1 AND applicant_id = $2 AND position_id = $3`,
      [campaign.id, user.id, position.id]
    );

    if (existingResult.rows.length > 0) {
      const existingId = existingResult.rows[0].id;
      throw new AppError(
        409,
        'DUPLICATE_APPLICATION',
        'You have already submitted an application for this position.',
        {
          positionId: `An existing application (${existingId}) already exists for ${position.title}.`,
        }
      );
    }

    const seqResult = await client.query(
      `SELECT COALESCE(
         MAX(CASE WHEN id ~ '^A[0-9]+$' THEN SUBSTRING(id FROM 2)::int ELSE 0 END),
         0
       ) AS max_num
       FROM applications`
    );
    const nextNum = Number(seqResult.rows[0]?.max_num || 0) + 1;
    const applicationId = `A${String(nextNum).padStart(2, '0')}`;

    const storageKey = await saveValidatedPdf(file.buffer);
    const safeDisplayName =
      path.basename(file.originalname || `${studentId}_CV.pdf`) || `${studentId}_CV.pdf`;

    try {
      const insertResult = await client.query(
        `INSERT INTO applications (
           id, campaign_id, applicant_id, position_id, position_title, department,
           full_name, student_id, email, phone, major, year_of_study,
           motivation_statement, word_count, availability_slots,
           cv_file_name, cv_storage_key, cv_file_size_bytes,
           screening_status, internal_note, final_result
         ) VALUES (
           $1, $2, $3, $4, $5, $6,
           $7, $8, $9, $10, $11, $12,
           $13, $14, $15::jsonb,
           $16, $17, $18,
           'submitted', '', 'pending'
         )
         RETURNING
           id, campaign_id, applicant_id, position_id, position_title, department,
           full_name, student_id, email, phone, major, year_of_study,
           motivation_statement, word_count, availability_slots,
           cv_file_name, cv_storage_key, cv_file_size_bytes,
           submitted_at, screening_status, internal_note, final_result, result_published_at`,
        [
          applicationId,
          campaign.id,
          user.id,
          position.id,
          position.title,
          position.department,
          fullName,
          studentId,
          email,
          phone,
          major,
          yearOfStudy,
          motivationStatement,
          words.length,
          JSON.stringify(availabilitySlots),
          safeDisplayName,
          storageKey,
          file.buffer.length,
        ]
      );

      return {
        ...insertResult.rows[0],
        results_published: campaign.results_published,
        campaign_results_published_at: campaign.results_published_at,
        schedule_status: null,
        assignment_id: null,
      };
    } catch (err) {
      await fs.rm(resolveStoredPdfPath(storageKey), { force: true }).catch(() => {});
      throw err;
    }
  });

  return {
    application: serializeApplicationDetail(createdRow, { includeInternalNote: false }),
  };
}

export async function updateApplicationNote(applicationId, internalNote) {
  return withTransaction(async (client) => {
    const existingResult = await client.query(
      'SELECT id, campaign_id FROM applications WHERE id = $1',
      [applicationId]
    );
    const existing = existingResult.rows[0];

    if (await isScheduleConfirmed(client, existing?.campaign_id || DEFAULT_CAMPAIGN_ID)) {
      throw new AppError(
        409,
        'SCHEDULE_CONFIRMED',
        'Applications are read-only after schedule confirmation.'
      );
    }

    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', `Application ${applicationId} was not found.`);
    }

    await client.query('UPDATE applications SET internal_note = $1 WHERE id = $2', [
      internalNote,
      applicationId,
    ]);

    const updatedRow = await loadApplicationDetailRow(client, applicationId);
    return {
      application: serializeApplicationDetail(updatedRow, { includeInternalNote: true }),
    };
  });
}

export async function updateApplicationDecision(applicationId, decision) {
  return withTransaction(async (client) => {
    const existingResult = await client.query(
      'SELECT id, campaign_id FROM applications WHERE id = $1',
      [applicationId]
    );
    const existing = existingResult.rows[0];

    if (await isScheduleConfirmed(client, existing?.campaign_id || DEFAULT_CAMPAIGN_ID)) {
      throw new AppError(
        409,
        'SCHEDULE_CONFIRMED',
        'Screening decisions are locked after schedule confirmation.'
      );
    }

    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', `Application ${applicationId} was not found.`);
    }

    await client.query('UPDATE applications SET screening_status = $1 WHERE id = $2', [
      decision,
      applicationId,
    ]);

    const [updatedRow, statistics] = await Promise.all([
      loadApplicationDetailRow(client, applicationId),
      computeApplicationStatistics(client, existing.campaign_id),
    ]);

    return {
      application: serializeApplicationDetail(updatedRow, { includeInternalNote: true }),
      statistics,
    };
  });
}
