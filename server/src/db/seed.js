import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { pool, withTransaction } from './pool.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const SEED_A01_INTERNAL_NOTE =
  'Strong campus storytelling sample; verify Tuesday morning availability.';

const SEED_USERS = [
  {
    id: 'u-exec',
    name: 'Lê Minh Khôi',
    email: 'exec@clubflow.test',
    password: 'exec-demo',
    role: 'executive',
    studentId: null,
  },
  {
    id: 'u-studenta',
    name: 'Nguyễn Minh Anh',
    email: 'studenta@clubflow.test',
    password: 'studenta-demo',
    role: 'applicant',
    studentId: 'S20241001',
  },
  {
    id: 'u-studentb',
    name: 'Lê Thu Hà',
    email: 'studentb@clubflow.test',
    password: 'studentb-demo',
    role: 'applicant',
    studentId: 'S20241002',
  },
  {
    id: 'u-studentc',
    name: 'Phạm Quốc Bảo',
    email: 'studentc@clubflow.test',
    password: 'studentc-demo',
    role: 'applicant',
    studentId: 'S20241003',
  },
  {
    id: 'u-studentd',
    name: 'Đỗ Đức Thắng',
    email: 'studentd@clubflow.test',
    password: 'studentd-demo',
    role: 'applicant',
    studentId: 'S20241004',
  },
  {
    id: 'u-studente',
    name: 'Vũ Mai Linh',
    email: 'studente@clubflow.test',
    password: 'studente-demo',
    role: 'applicant',
    studentId: 'S20241005',
  },
  {
    id: 'u-studentf',
    name: 'Bùi Quang Huy',
    email: 'studentf@clubflow.test',
    password: 'studentf-demo',
    role: 'applicant',
    studentId: 'S20241006',
  },
  {
    id: 'u-studentg',
    name: 'Ngô Khánh Vy',
    email: 'studentg@clubflow.test',
    password: 'studentg-demo',
    role: 'applicant',
    studentId: 'S20241007',
  },
  {
    id: 'u-int-content',
    name: 'Trần Gia Huy',
    email: 'int-content@clubflow.test',
    password: 'int-content-demo',
    role: 'interviewer',
    studentId: null,
  },
  {
    id: 'u-int-comms',
    name: 'Hoàng Thảo Vy',
    email: 'int-comms@clubflow.test',
    password: 'int-comms-demo',
    role: 'interviewer',
    studentId: null,
  },
  {
    id: 'u-int-ops',
    name: 'Phạm Minh Đức',
    email: 'int-ops@clubflow.test',
    password: 'int-ops-demo',
    role: 'interviewer',
    studentId: null,
  },
];

const SEED_CAMPAIGN = {
  id: 'camp-2026-fall',
  name: 'SAB Recruitment 2026',
  clubName: 'Student Activities Board (SAB)',
  description:
    'Join our student community to organize campus events, build multimedia campaigns, and support student life.',
  openingDate: '2026-11-10',
  closingDate: '2026-11-30',
  interviewDate: '2026-12-07',
  instructions:
    'Submit one application per position with a PDF CV (max 5 MB), a motivation statement (max 300 words), and your interview slot availability.',
  status: 'published',
  draftSavedAt: '2026-11-10T08:00:00.000Z',
  publishedAt: '2026-11-10T08:30:00.000Z',
};

const SEED_POSITIONS = [
  {
    id: 'pos-content',
    department: 'Media & Communications',
    title: 'Content Team Specialist',
    quota: 3,
    description: 'Write engaging social media posts, press copy, and campaign narratives.',
    requirements: 'Strong copywriting skills and familiarity with student communication channels.',
    sortOrder: 0,
  },
  {
    id: 'pos-comms',
    department: 'Media & Communications',
    title: 'Communications Coordinator',
    quota: 2,
    description: 'Coordinate external outreach, partner messaging, and event PR.',
    requirements: 'Clear verbal communication and stakeholder coordination skills.',
    sortOrder: 1,
  },
  {
    id: 'pos-design',
    department: 'Creative Arts',
    title: 'Design & Media Specialist',
    quota: 2,
    description: 'Produce event posters, stage visuals, and digital flyers.',
    requirements: 'Proficiency in Figma or Adobe Creative Suite and basic visual design portfolio.',
    sortOrder: 2,
  },
  {
    id: 'pos-events',
    department: 'Logistics & Planning',
    title: 'Event Operations Coordinator',
    quota: 5,
    description: 'Support on-ground logistics, venue booking coordination, and stage management.',
    requirements: 'Teamwork, problem-solving under pressure, and event coordination experience.',
    sortOrder: 3,
  },
];

const SEED_ROOMS = [
  { id: 'room-a', name: 'Room A (Media Lab)', location: 'Building B, 201', sortOrder: 0 },
  { id: 'room-b', name: 'Room B (Seminar 302)', location: 'Building B, 302', sortOrder: 1 },
  { id: 'room-c', name: 'Room C (Design Studio)', location: 'Building C, 105', sortOrder: 2 },
];

const SEED_SLOTS = [
  '09:00-09:20',
  '09:20-09:40',
  '09:40-10:00',
  '10:00-10:20',
  '10:20-10:40',
  '10:40-11:00',
  '11:00-11:20',
  '11:20-11:40',
  '11:40-12:00',
];

const SEED_INTERVIEWERS = [
  {
    userId: 'u-int-content',
    positionIds: ['pos-content', 'pos-design'],
    availableSlots: [
      '09:00-09:20',
      '09:20-09:40',
      '09:40-10:00',
      '10:00-10:20',
      '10:20-10:40',
      '10:40-11:00',
      '11:00-11:20',
      '11:20-11:40',
      '11:40-12:00',
    ],
  },
  {
    userId: 'u-int-comms',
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
    userId: 'u-int-ops',
    positionIds: ['pos-events'],
    availableSlots: ['09:00-09:20', '09:20-09:40', '09:40-10:00', '10:00-10:20', '10:20-10:40'],
  },
];

const SEED_APPLICATIONS = [
  {
    id: 'A01',
    applicantId: 'u-studenta',
    positionId: 'pos-content',
    positionTitle: 'Content Team Specialist',
    department: 'Media & Communications',
    fullName: 'Nguyễn Minh Anh',
    studentId: 'S20241001',
    email: 'studenta@clubflow.test',
    phone: '0912345678',
    major: 'Business IT',
    yearOfStudy: 2,
    motivationStatement:
      'I enjoy writing student event recaps and social media stories that connect freshmen with campus clubs. I previously managed our high school media page and want to contribute creative storytelling to SAB Content Team this coming fall semester.',
    wordCount: 38,
    availabilitySlots: ['09:00-09:20', '09:40-10:00', '10:20-10:40'],
    cvFileName: 'NguyenMinhAnh_CV_2026.pdf',
    cvStorageKey: 'seed-a01.pdf',
    cvFileSizeBytes: 1433600,
    submittedAt: '2026-11-11T09:00:00.000Z',
    screeningStatus: 'submitted',
    internalNote: SEED_A01_INTERNAL_NOTE,
  },
  {
    id: 'A02',
    applicantId: 'u-studenta',
    positionId: 'pos-comms',
    positionTitle: 'Communications Coordinator',
    department: 'Media & Communications',
    fullName: 'Nguyễn Minh Anh',
    studentId: 'S20241001',
    email: 'studenta@clubflow.test',
    phone: '0912345678',
    major: 'Business IT',
    yearOfStudy: 2,
    motivationStatement:
      'I want to help coordinate external partner communications and sponsor outreach for SAB campus events.',
    wordCount: 15,
    availabilitySlots: ['09:00-09:20'],
    cvFileName: 'NguyenMinhAnh_CV_2026.pdf',
    cvStorageKey: 'seed-a02.pdf',
    cvFileSizeBytes: 1433600,
    submittedAt: '2026-11-11T09:30:00.000Z',
    screeningStatus: 'submitted',
    internalNote: '',
  },
  {
    id: 'A03',
    applicantId: 'u-studentb',
    positionId: 'pos-content',
    positionTitle: 'Content Team Specialist',
    department: 'Media & Communications',
    fullName: 'Lê Thu Hà',
    studentId: 'S20241002',
    email: 'studentb@clubflow.test',
    phone: '0913456789',
    major: 'Journalism & Media',
    yearOfStudy: 2,
    motivationStatement:
      'Writing campus feature stories and editorial newsletters is my passion and I have edited two student magazines.',
    wordCount: 17,
    availabilitySlots: ['09:20-09:40', '10:00-10:20'],
    cvFileName: 'LeThuHa_CV_2026.pdf',
    cvStorageKey: 'seed-a03.pdf',
    cvFileSizeBytes: 980480,
    submittedAt: '2026-11-12T10:15:00.000Z',
    screeningStatus: 'shortlisted',
    internalNote: 'Strong copywriting sample from faculty newsletter.',
  },
  {
    id: 'A04',
    applicantId: 'u-studentc',
    positionId: 'pos-design',
    positionTitle: 'Design & Media Specialist',
    department: 'Creative Arts',
    fullName: 'Phạm Quốc Bảo',
    studentId: 'S20241003',
    email: 'studentc@clubflow.test',
    phone: '0914567890',
    major: 'Digital Design',
    yearOfStudy: 3,
    motivationStatement:
      'I design event posters, stage backdrops, and social media graphics in Figma and Illustrator.',
    wordCount: 14,
    availabilitySlots: ['11:20-11:40', '11:40-12:00'],
    cvFileName: 'PhamQuocBao_Portfolio_CV.pdf',
    cvStorageKey: 'seed-a04.pdf',
    cvFileSizeBytes: 2150400,
    submittedAt: '2026-11-12T14:20:00.000Z',
    screeningStatus: 'shortlisted',
    internalNote: 'Great Figma portfolio.',
  },
  {
    id: 'A05',
    applicantId: 'u-studentd',
    positionId: 'pos-events',
    positionTitle: 'Event Operations Coordinator',
    department: 'Logistics & Planning',
    fullName: 'Đỗ Đức Thắng',
    studentId: 'S20241004',
    email: 'studentd@clubflow.test',
    phone: '0915678901',
    major: 'Computer Science',
    yearOfStudy: 2,
    motivationStatement:
      'I have coordinated stage logistics and registration booths for faculty tech days and orientation camps.',
    wordCount: 15,
    availabilitySlots: ['09:20-09:40', '10:00-10:20'],
    cvFileName: 'DoDucThang_CV.pdf',
    cvStorageKey: 'seed-a05.pdf',
    cvFileSizeBytes: 768000,
    submittedAt: '2026-11-13T11:00:00.000Z',
    screeningStatus: 'shortlisted',
    internalNote: 'Organized orientation week booths.',
  },
  {
    id: 'A06',
    applicantId: 'u-studente',
    positionId: 'pos-events',
    positionTitle: 'Event Operations Coordinator',
    department: 'Logistics & Planning',
    fullName: 'Vũ Mai Linh',
    studentId: 'S20241005',
    email: 'studente@clubflow.test',
    phone: '0916789012',
    major: 'Hospitality Management',
    yearOfStudy: 3,
    motivationStatement:
      'I enjoy planning event timelines, managing volunteer teams, and keeping campus programs running smoothly.',
    wordCount: 14,
    availabilitySlots: ['09:40-10:00', '10:20-10:40'],
    cvFileName: 'VuMaiLinh_CV.pdf',
    cvStorageKey: 'seed-a06.pdf',
    cvFileSizeBytes: 1126400,
    submittedAt: '2026-11-14T15:45:00.000Z',
    screeningStatus: 'shortlisted',
    internalNote: 'Well prepared for logistics coordination.',
  },
  {
    id: 'A07',
    applicantId: 'u-studentf',
    positionId: 'pos-comms',
    positionTitle: 'Communications Coordinator',
    department: 'Media & Communications',
    fullName: 'Bùi Quang Huy',
    studentId: 'S20241006',
    email: 'studentf@clubflow.test',
    phone: '0917890123',
    major: 'International Relations',
    yearOfStudy: 1,
    motivationStatement: 'I want to learn student outreach and event promotion with SAB.',
    wordCount: 11,
    availabilitySlots: ['10:00-10:20', '10:40-11:00'],
    cvFileName: 'BuiQuangHuy_CV.pdf',
    cvStorageKey: 'seed-a07.pdf',
    cvFileSizeBytes: 614400,
    submittedAt: '2026-11-15T08:40:00.000Z',
    screeningStatus: 'submitted',
    internalNote: '',
  },
  {
    id: 'A08',
    applicantId: 'u-studentg',
    positionId: 'pos-design',
    positionTitle: 'Design & Media Specialist',
    department: 'Creative Arts',
    fullName: 'Ngô Khánh Vy',
    studentId: 'S20241007',
    email: 'studentg@clubflow.test',
    phone: '0918901234',
    major: 'Multimedia',
    yearOfStudy: 1,
    motivationStatement: 'I am eager to practice poster design and photography for student events.',
    wordCount: 12,
    availabilitySlots: ['10:40-11:00'],
    cvFileName: 'NgoKhanhVy_CV.pdf',
    cvStorageKey: 'seed-a08.pdf',
    cvFileSizeBytes: 842000,
    submittedAt: '2026-11-15T16:10:00.000Z',
    screeningStatus: 'rejected',
    internalNote: 'Missing visual portfolio samples.',
  },
];

function buildMinimalPdf(label) {
  return Buffer.from(
    `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [] /Count 0 >> endobj\n%% ${label}\n%%EOF\n`,
    'utf8'
  );
}

export async function ensureSchema(client = pool) {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = await fs.readFile(schemaPath, 'utf8');
  await client.query(sql);
}

async function seedUploadFiles() {
  await fs.mkdir(env.uploadDir, { recursive: true });
  const existing = await fs.readdir(env.uploadDir);
  await Promise.all(
    existing.map((entry) =>
      fs.rm(path.join(env.uploadDir, entry), { recursive: true, force: true })
    )
  );

  for (const app of SEED_APPLICATIONS) {
    await fs.writeFile(
      path.join(env.uploadDir, app.cvStorageKey),
      buildMinimalPdf(`ClubFlow Seed CV ${app.id} - ${app.fullName}`)
    );
  }
}

export async function seedDatabase() {
  await ensureSchema();

  const hashedUsers = await Promise.all(
    SEED_USERS.map(async (user) => ({
      ...user,
      passwordHash: await bcrypt.hash(user.password, 10),
    }))
  );

  await withTransaction(async (client) => {
    await client.query(`
      TRUNCATE TABLE
        notifications,
        assessments,
        schedule_assignments,
        schedules,
        applications,
        interviewer_profiles,
        interview_setups,
        rooms,
        positions,
        campaigns,
        users
      RESTART IDENTITY CASCADE
    `);

    for (const user of hashedUsers) {
      await client.query(
        `INSERT INTO users (id, name, email, password_hash, role, student_id)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [user.id, user.name, user.email, user.passwordHash, user.role, user.studentId]
      );
    }

    await client.query(
      `INSERT INTO campaigns (
         id, name, club_name, description, opening_date, closing_date,
         interview_date, instructions, status, draft_saved_at, published_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        SEED_CAMPAIGN.id,
        SEED_CAMPAIGN.name,
        SEED_CAMPAIGN.clubName,
        SEED_CAMPAIGN.description,
        SEED_CAMPAIGN.openingDate,
        SEED_CAMPAIGN.closingDate,
        SEED_CAMPAIGN.interviewDate,
        SEED_CAMPAIGN.instructions,
        SEED_CAMPAIGN.status,
        SEED_CAMPAIGN.draftSavedAt,
        SEED_CAMPAIGN.publishedAt,
      ]
    );

    for (const pos of SEED_POSITIONS) {
      await client.query(
        `INSERT INTO positions (id, campaign_id, department, title, quota, description, requirements, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          pos.id,
          SEED_CAMPAIGN.id,
          pos.department,
          pos.title,
          pos.quota,
          pos.description,
          pos.requirements,
          pos.sortOrder,
        ]
      );
    }

    for (const room of SEED_ROOMS) {
      await client.query(
        `INSERT INTO rooms (id, name, location, sort_order) VALUES ($1, $2, $3, $4)`,
        [room.id, room.name, room.location, room.sortOrder]
      );
    }

    await client.query(
      `INSERT INTO interview_setups (campaign_id, slot_duration_minutes, selected_room_ids, available_slots)
       VALUES ($1, $2, $3::jsonb, $4::jsonb)`,
      [
        SEED_CAMPAIGN.id,
        20,
        JSON.stringify(SEED_ROOMS.map((r) => r.id)),
        JSON.stringify(SEED_SLOTS),
      ]
    );

    for (const iv of SEED_INTERVIEWERS) {
      await client.query(
        `INSERT INTO interviewer_profiles (user_id, campaign_id, position_ids, available_slots)
         VALUES ($1, $2, $3::jsonb, $4::jsonb)`,
        [
          iv.userId,
          SEED_CAMPAIGN.id,
          JSON.stringify(iv.positionIds),
          JSON.stringify(iv.availableSlots),
        ]
      );
    }

    for (const app of SEED_APPLICATIONS) {
      await client.query(
        `INSERT INTO applications (
           id, campaign_id, applicant_id, position_id, position_title, department,
           full_name, student_id, email, phone, major, year_of_study,
           motivation_statement, word_count, availability_slots,
           cv_file_name, cv_storage_key, cv_file_size_bytes,
           submitted_at, screening_status, internal_note
         ) VALUES (
           $1, $2, $3, $4, $5, $6,
           $7, $8, $9, $10, $11, $12,
           $13, $14, $15::jsonb,
           $16, $17, $18,
           $19, $20, $21
         )`,
        [
          app.id,
          SEED_CAMPAIGN.id,
          app.applicantId,
          app.positionId,
          app.positionTitle,
          app.department,
          app.fullName,
          app.studentId,
          app.email,
          app.phone,
          app.major,
          app.yearOfStudy,
          app.motivationStatement,
          app.wordCount,
          JSON.stringify(app.availabilitySlots),
          app.cvFileName,
          app.cvStorageKey,
          app.cvFileSizeBytes,
          app.submittedAt,
          app.screeningStatus,
          app.internalNote,
        ]
      );
    }

    await client.query(
      `INSERT INTO schedules (campaign_id, status, interview_date, window_start, window_end, slot_duration_minutes)
       VALUES ($1, 'not_generated', $2, '09:00', '12:00', 20)`,
      [SEED_CAMPAIGN.id, SEED_CAMPAIGN.interviewDate]
    );
  });

  await seedUploadFiles();
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  seedDatabase()
    .then(async () => {
      console.log('ClubFlow database seeded successfully.');
      await pool.end();
    })
    .catch(async (err) => {
      console.error('Database seed failed:', err);
      await pool.end();
      process.exit(1);
    });
}
