import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

const PDF_MAGIC = Buffer.from('%PDF-', 'ascii');

export const cvUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxCvBytes,
    files: 1,
  },
}).single('cv');

export function isPdfBuffer(buffer) {
  return (
    Buffer.isBuffer(buffer) &&
    buffer.length >= PDF_MAGIC.length &&
    buffer.subarray(0, 5).equals(PDF_MAGIC)
  );
}

export function validateUploadedPdf(file) {
  if (!file) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Application validation failed.', {
      cv: 'CV PDF file is required.',
    });
  }
  if (file.size > env.maxCvBytes) {
    throw new AppError(413, 'VALIDATION_ERROR', 'Application validation failed.', {
      cv: 'CV file must not exceed 5 MB.',
    });
  }
  if (!isPdfBuffer(file.buffer)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Application validation failed.', {
      cv: 'CV must be a valid PDF file.',
    });
  }
}

export async function saveValidatedPdf(buffer) {
  await fs.mkdir(env.uploadDir, { recursive: true });
  const storageKey = `${crypto.randomUUID()}.pdf`;
  const targetPath = path.resolve(env.uploadDir, storageKey);
  if (!targetPath.startsWith(path.resolve(env.uploadDir) + path.sep)) {
    throw new AppError(500, 'INTERNAL_ERROR', 'Invalid upload storage path.');
  }
  await fs.writeFile(targetPath, buffer);
  return storageKey;
}

export function resolveStoredPdfPath(storageKey) {
  const safeBase = path.basename(storageKey);
  const resolved = path.resolve(env.uploadDir, safeBase);
  if (!resolved.startsWith(path.resolve(env.uploadDir) + path.sep)) {
    throw new AppError(404, 'NOT_FOUND', 'CV file not found.');
  }
  return resolved;
}
