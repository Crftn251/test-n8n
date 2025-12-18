import crypto from 'node:crypto';

export function sha256Utf8(text) {
  return crypto.createHash('sha256').update(String(text ?? ''), 'utf8').digest('hex');
}


