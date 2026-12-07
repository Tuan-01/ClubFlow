import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(serverRoot, '.env') });

function requireEnv(name) {
  const value = process.env[name];
  if (typeof value !== 'string' || value.trim().length === 0) {
    console.error(`Fatal: ${name} environment variable is required.`);
    process.exit(1);
  }
  return value.trim();
}

const port = Number(process.env.PORT || 3001);
if (!Number.isInteger(port) || port <= 0 || port > 65535) {
  console.error('Fatal: PORT must be a valid TCP port number.');
  process.exit(1);
}

const jwtSecret = requireEnv('JWT_SECRET');
const databaseUrl = requireEnv('DATABASE_URL');

const uploadDirRaw = (process.env.UPLOAD_DIR || './uploads').trim();
const uploadDir = path.isAbsolute(uploadDirRaw)
  ? uploadDirRaw
  : path.resolve(serverRoot, uploadDirRaw);

const corsOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);

const appToday = (process.env.APP_TODAY || '2026-11-18').trim();

export const env = Object.freeze({
  serverRoot,
  port,
  databaseUrl,
  jwtSecret,
  appToday,
  uploadDir,
  corsOrigins,
  jwtExpiresIn: '24h',
  maxCvBytes: 5 * 1024 * 1024,
});
