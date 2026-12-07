import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { pool, withTransaction } from '../db/pool.js';
import { AppError } from '../middleware/errorHandler.js';

/**
 * Campaign & interview setup service (Owner: Tuân - 24127579).
 */
export const DEFAULT_CAMPAIGN_ID = 'camp-2026-fall';

export function isValidDateStr(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function toMinutes(hhmm) {
  const [hh, mm] = hhmm.split(':').map(Number);
  return hh * 60 + mm;
}

function fromMinutes(totalMinutes) {
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function isValidTimeSlot(slot) {
  if (typeof slot !== 'string' || !/^\d{2}:\d{2}-\d{2}:\d{2}$/.test(slot)) {
    return false;
  }
  const [start, end] = slot.split('-');
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  if (sh < 0 || sh > 23 || sm < 0 || sm > 59 || eh < 0 || eh > 23 || em < 0 || em > 59) {
    return false;
  }
  return toMinutes(start) < toMinutes(end);
}

export function generateSlots(startHHMM, endHHMM, durationMinutes) {
  const start = toMinutes(startHHMM);
  const end = toMinutes(endHHMM);
  const slots = [];
  for (let t = start; t + durationMinutes <= end; t += durationMinutes) {
    slots.push(`${fromMinutes(t)}-${fromMinutes(t + durationMinutes)}`);
  }
  return slots;
}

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

export async function isScheduleConfirmed(client = pool, campaignId = DEFAULT_CAMPAIGN_ID) {
  const { rows } = await client.query(
    "SELECT status FROM schedules WHERE campaign_id = $1 AND status = 'confirmed'",
    [campaignId]
  );
  return rows.length > 0;
}

async function findActiveCampaignRow(client = pool) {
  const { rows } = await client.query(
    `SELECT id, name, club_name, description, opening_date, closing_date,
            interview_date, instructions, status, draft_saved_at, published_at
       FROM campaigns
      ORDER BY (id = $1) DESC, id ASC
      LIMIT 1`,
    [DEFAULT_CAMPAIGN_ID]
  );
  return rows[0] || null;
}

async function ensureActiveCampaignRow(client) {
  const existing = await findActiveCampaignRow(client);
  if (existing) {
    return existing;
  }
  const { rows } = await client.query(
    `INSERT INTO campaigns (id, status)
     VALUES ($1, 'draft')
     RETURNING id, name, club_name, description, opening_date, closing_date,
               interview_date, instructions, status, draft_saved_at, published_at`,
    [DEFAULT_CAMPAIGN_ID]
  );
  return rows[0];
}

async function loadPositions(client, campaignId) {
  const { rows } = await client.query(
    `SELECT id, department, title, quota, description, requirements
       FROM positions
      WHERE campaign_id = $1
      ORDER BY sort_order ASC, id ASC`,
    [campaignId]
  );
  return rows.map((row) => ({
    id: row.id,
    department: row.department,
    title: row.title,
    quota: row.quota,
    description: row.description,
    requirements: row.requirements,
  }));
}

async function loadInterviewSetupRow(client, campaignId) {
  const { rows } = await client.query(
    `SELECT campaign_id, slot_duration_minutes, selected_room_ids, available_slots
       FROM interview_setups
      WHERE campaign_id = $1`,
    [campaignId]
  );
  return rows[0] || null;
}

async function buildExecutiveCampaignView(client, campaignRow) {
  const positions = await loadPositions(client, campaignRow.id);
  const confirmed = await isScheduleConfirmed(client, campaignRow.id);

  return {
    id: campaignRow.id,
    name: campaignRow.name,
    clubName: campaignRow.club_name,
    description: campaignRow.description,
    openingDate: campaignRow.opening_date,
    closingDate: campaignRow.closing_date,
    interviewDate: campaignRow.interview_date,
    instructions: campaignRow.instructions,
    status: campaignRow.status,
    applicationsOpen: computeApplicationsOpen(campaignRow),
    isReadOnly: confirmed,
    draftSavedAt: formatTimestamp(campaignRow.draft_saved_at),
    publishedAt: formatTimestamp(campaignRow.published_at),
    positions,
  };
}

async function syncPositions(client, campaignId, incomingPositions) {
  const keptIds = [];

  for (let index = 0; index < incomingPositions.length; index += 1) {
    const pos = incomingPositions[index];
    const id =
      pos.id && pos.id.trim().length > 0 ? pos.id.trim() : `pos-${crypto.randomUUID().slice(0, 8)}`;
    keptIds.push(id);

    await client.query(
      `INSERT INTO positions (id, campaign_id, department, title, quota, description, requirements, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (id) DO UPDATE SET
         department = EXCLUDED.department,
         title = EXCLUDED.title,
         quota = EXCLUDED.quota,
         description = EXCLUDED.description,
         requirements = EXCLUDED.requirements,
         sort_order = EXCLUDED.sort_order
       WHERE positions.campaign_id = EXCLUDED.campaign_id`,
      [
        id,
        campaignId,
        pos.department ?? '',
        pos.title ?? '',
        pos.quota ?? 1,
        pos.description ?? '',
        pos.requirements ?? '',
        index,
      ]
    );
  }

  try {
    if (keptIds.length === 0) {
      await client.query('DELETE FROM positions WHERE campaign_id = $1', [campaignId]);
    } else {
      await client.query(
        'DELETE FROM positions WHERE campaign_id = $1 AND NOT (id = ANY($2::text[]))',
        [campaignId, keptIds]
      );
    }
  } catch (err) {
    if (err?.code === '23503') {
      throw new AppError(
        409,
        'POSITION_IN_USE',
        'Cannot remove a position that already has applications or schedule assignments.'
      );
    }
    throw err;
  }
}

export async function getPublicCampaign() {
  const campaignRow = await findActiveCampaignRow(pool);
  if (!campaignRow || campaignRow.status === 'draft') {
    throw new AppError(
      404,
      'CAMPAIGN_NOT_PUBLISHED',
      'No recruitment campaign is currently published.'
    );
  }

  const [positions, setupRow] = await Promise.all([
    loadPositions(pool, campaignRow.id),
    loadInterviewSetupRow(pool, campaignRow.id),
  ]);

  const slotDurationMinutes = setupRow?.slot_duration_minutes ?? 20;
  const availableTimeSlots = Array.isArray(setupRow?.available_slots)
    ? setupRow.available_slots
    : [];

  return {
    campaign: {
      id: campaignRow.id,
      name: campaignRow.name,
      clubName: campaignRow.club_name,
      description: campaignRow.description,
      openingDate: campaignRow.opening_date,
      closingDate: campaignRow.closing_date,
      interviewDate: campaignRow.interview_date,
      instructions: campaignRow.instructions,
      status: campaignRow.status,
      applicationsOpen: computeApplicationsOpen(campaignRow),
      publishedAt: formatTimestamp(campaignRow.published_at),
      slotDurationMinutes,
      availableTimeSlots,
      positions,
    },
  };
}

export async function getExecutiveCampaign() {
  const campaignRow = await findActiveCampaignRow(pool);
  if (!campaignRow) {
    throw new AppError(404, 'NOT_FOUND', 'Campaign not found.');
  }

  const campaign = await buildExecutiveCampaignView(pool, campaignRow);
  return { campaign };
}

export async function saveCampaignDraft(draftData) {
  return withTransaction(async (client) => {
    const campaignRow = await ensureActiveCampaignRow(client);
    if (await isScheduleConfirmed(client, campaignRow.id)) {
      throw new AppError(
        409,
        'SCHEDULE_CONFIRMED',
        'Campaign is read-only after schedule confirmation.'
      );
    }

    const nextName = draftData.name !== undefined ? draftData.name : campaignRow.name;
    const nextClubName =
      draftData.clubName !== undefined ? draftData.clubName : campaignRow.club_name;
    const nextDescription =
      draftData.description !== undefined ? draftData.description : campaignRow.description;
    const nextOpeningDate =
      draftData.openingDate !== undefined ? draftData.openingDate : campaignRow.opening_date;
    const nextClosingDate =
      draftData.closingDate !== undefined ? draftData.closingDate : campaignRow.closing_date;
    const nextInterviewDate =
      draftData.interviewDate !== undefined ? draftData.interviewDate : campaignRow.interview_date;
    const nextInstructions =
      draftData.instructions !== undefined ? draftData.instructions : campaignRow.instructions;

    const { rows } = await client.query(
      `UPDATE campaigns
          SET name = $1,
              club_name = $2,
              description = $3,
              opening_date = $4,
              closing_date = $5,
              interview_date = $6,
              instructions = $7,
              draft_saved_at = NOW()
        WHERE id = $8
        RETURNING id, name, club_name, description, opening_date, closing_date,
                  interview_date, instructions, status, draft_saved_at, published_at`,
      [
        nextName,
        nextClubName,
        nextDescription,
        nextOpeningDate,
        nextClosingDate,
        nextInterviewDate,
        nextInstructions,
        campaignRow.id,
      ]
    );

    if (draftData.positions !== undefined) {
      await syncPositions(client, campaignRow.id, draftData.positions);
    }

    const campaign = await buildExecutiveCampaignView(client, rows[0]);
    return { campaign };
  });
}

export async function publishCampaign(publishData) {
  return withTransaction(async (client) => {
    const campaignRow = await ensureActiveCampaignRow(client);
    if (await isScheduleConfirmed(client, campaignRow.id)) {
      throw new AppError(
        409,
        'SCHEDULE_CONFIRMED',
        'Campaign is read-only after schedule confirmation.'
      );
    }

    const { rows } = await client.query(
      `UPDATE campaigns
          SET name = $1,
              club_name = $2,
              description = $3,
              opening_date = $4,
              closing_date = $5,
              interview_date = $6,
              instructions = $7,
              status = 'published',
              published_at = NOW()
        WHERE id = $8
        RETURNING id, name, club_name, description, opening_date, closing_date,
                  interview_date, instructions, status, draft_saved_at, published_at`,
      [
        publishData.name,
        publishData.clubName,
        publishData.description,
        publishData.openingDate,
        publishData.closingDate,
        publishData.interviewDate,
        publishData.instructions,
        campaignRow.id,
      ]
    );

    await syncPositions(client, campaignRow.id, publishData.positions);

    await client.query(
      `UPDATE schedules
          SET interview_date = $1
        WHERE campaign_id = $2`,
      [publishData.interviewDate, campaignRow.id]
    );

    const campaign = await buildExecutiveCampaignView(client, rows[0]);
    return { campaign };
  });
}

export async function closeCampaign() {
  return withTransaction(async (client) => {
    const campaignRow = await findActiveCampaignRow(client);
    const campaignId = campaignRow?.id || DEFAULT_CAMPAIGN_ID;

    if (await isScheduleConfirmed(client, campaignId)) {
      throw new AppError(
        409,
        'SCHEDULE_CONFIRMED',
        'Campaign is read-only after schedule confirmation.'
      );
    }

    if (!campaignRow || campaignRow.status === 'draft') {
      throw new AppError(409, 'CAMPAIGN_NOT_PUBLISHED', 'Cannot close a draft campaign.');
    }

    const { rows } = await client.query(
      `UPDATE campaigns
          SET status = 'closed'
        WHERE id = $1
        RETURNING id, name, club_name, description, opening_date, closing_date,
                  interview_date, instructions, status, draft_saved_at, published_at`,
      [campaignRow.id]
    );

    const campaign = await buildExecutiveCampaignView(client, rows[0]);
    return { campaign };
  });
}

async function buildInterviewSetupView(client, campaignRow) {
  const setupRow = await loadInterviewSetupRow(client, campaignRow.id);
  const roomsResult = await client.query(
    'SELECT id, name, location FROM rooms ORDER BY sort_order ASC, id ASC'
  );
  const positions = await loadPositions(client, campaignRow.id);
  const interviewersResult = await client.query(
    `SELECT u.id, u.name, u.email, ip.position_ids, ip.available_slots
       FROM interviewer_profiles ip
       JOIN users u ON u.id = ip.user_id
      WHERE ip.campaign_id = $1 AND u.role = 'interviewer'
      ORDER BY u.id ASC`,
    [campaignRow.id]
  );
  const confirmed = await isScheduleConfirmed(client, campaignRow.id);

  return {
    campaignId: campaignRow.id,
    interviewDate: campaignRow.interview_date,
    slotDurationMinutes: setupRow?.slot_duration_minutes ?? 20,
    isReadOnly: confirmed,
    selectedRoomIds: Array.isArray(setupRow?.selected_room_ids) ? setupRow.selected_room_ids : [],
    rooms: roomsResult.rows.map((room) => ({
      id: room.id,
      name: room.name,
      location: room.location,
    })),
    positions: positions.map((pos) => ({
      id: pos.id,
      title: pos.title,
      department: pos.department,
    })),
    availableSlots: Array.isArray(setupRow?.available_slots) ? setupRow.available_slots : [],
    interviewers: interviewersResult.rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      positionIds: Array.isArray(row.position_ids) ? row.position_ids : [],
      availableSlots: Array.isArray(row.available_slots) ? row.available_slots : [],
    })),
  };
}

export async function getInterviewSetup() {
  const campaignRow = await findActiveCampaignRow(pool);
  if (!campaignRow) {
    throw new AppError(404, 'NOT_FOUND', 'Campaign not found.');
  }

  const setup = await buildInterviewSetupView(pool, campaignRow);
  return { setup };
}

export async function updateInterviewSetup(setupData) {
  return withTransaction(async (client) => {
    const campaignRow = await findActiveCampaignRow(client);
    if (!campaignRow) {
      throw new AppError(404, 'NOT_FOUND', 'Campaign not found.');
    }

    if (await isScheduleConfirmed(client, campaignRow.id)) {
      throw new AppError(
        409,
        'SCHEDULE_CONFIRMED',
        'Interview setup is read-only after schedule confirmation.'
      );
    }

    const roomsResult = await client.query('SELECT id FROM rooms');
    const positionsResult = await client.query('SELECT id FROM positions WHERE campaign_id = $1', [
      campaignRow.id,
    ]);
    const interviewerUsersResult = await client.query(
      "SELECT id FROM users WHERE role = 'interviewer'"
    );

    const validRoomIds = new Set(roomsResult.rows.map((r) => r.id));
    const validPositionIds = new Set(positionsResult.rows.map((p) => p.id));
    const validInterviewerIds = new Set(interviewerUsersResult.rows.map((u) => u.id));

    const fields = {};

    if (setupData.selectedRoomIds.some((roomId) => !validRoomIds.has(roomId))) {
      fields.selectedRoomIds = 'Selected rooms must exist in the pre-configured room list.';
    }

    setupData.interviewers.forEach((iv, index) => {
      if (!validInterviewerIds.has(iv.id)) {
        fields[`interviewers[${index}].id`] = 'Unknown interviewer ID.';
      }
      if (iv.positionIds.some((posId) => !validPositionIds.has(posId))) {
        fields[`interviewers[${index}].positionIds`] =
          'Select at least one valid position for each interviewer.';
      }
      if (iv.availableSlots.some((slot) => !isValidTimeSlot(slot))) {
        fields[`interviewers[${index}].availableSlots`] =
          'Provide at least one valid HH:MM-HH:MM slot.';
      }
    });

    if (Object.keys(fields).length > 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid interview setup configuration.', fields);
    }

    const uniqueRoomIds = [...new Set(setupData.selectedRoomIds)];
    const availableSlots = generateSlots('09:00', '12:00', setupData.slotDurationMinutes);

    await client.query(
      `INSERT INTO interview_setups (campaign_id, slot_duration_minutes, selected_room_ids, available_slots)
       VALUES ($1, $2, $3::jsonb, $4::jsonb)
       ON CONFLICT (campaign_id) DO UPDATE SET
         slot_duration_minutes = EXCLUDED.slot_duration_minutes,
         selected_room_ids = EXCLUDED.selected_room_ids,
         available_slots = EXCLUDED.available_slots`,
      [
        campaignRow.id,
        setupData.slotDurationMinutes,
        JSON.stringify(uniqueRoomIds),
        JSON.stringify(availableSlots),
      ]
    );

    await client.query(
      `UPDATE schedules
          SET slot_duration_minutes = $1
        WHERE campaign_id = $2`,
      [setupData.slotDurationMinutes, campaignRow.id]
    );

    await client.query('DELETE FROM interviewer_profiles WHERE campaign_id = $1', [campaignRow.id]);

    const seenInterviewers = new Map();
    for (const iv of setupData.interviewers) {
      seenInterviewers.set(iv.id, {
        id: iv.id,
        positionIds: [...new Set(iv.positionIds)],
        availableSlots: [...new Set(iv.availableSlots)],
      });
    }

    for (const iv of seenInterviewers.values()) {
      await client.query(
        `INSERT INTO interviewer_profiles (user_id, campaign_id, position_ids, available_slots)
         VALUES ($1, $2, $3::jsonb, $4::jsonb)`,
        [iv.id, campaignRow.id, JSON.stringify(iv.positionIds), JSON.stringify(iv.availableSlots)]
      );
    }

    const setup = await buildInterviewSetupView(client, campaignRow);
    return { setup };
  });
}
