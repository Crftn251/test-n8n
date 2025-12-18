import { ALWAYS_EXTRACT_KEYS, KEY_HINT_TOKENS, MARKDOWN_LIKE_KEYS, SKIP_SECRET_LIKE_KEYS } from './constants.mjs';

function looksSecretLikeKey(key) {
  const lower = String(key || '').toLowerCase();
  return SKIP_SECRET_LIKE_KEYS.some((needle) => lower.includes(needle));
}

function isString(value) {
  return typeof value === 'string' || value instanceof String;
}

function hasNewlines(text) {
  return String(text).includes('\n');
}

function chooseExtension({ key, value }) {
  if (key === 'jsCode' || key === 'functionCode') return 'js';
  if (key === 'pythonCode') return 'py';
  if (key === 'inputSchema') return 'json';
  if (key === 'jsonBody') return 'json';
  if (MARKDOWN_LIKE_KEYS.has(key)) return 'md';

  const trimmed = String(value ?? '').trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return 'txt';
  return 'txt';
}

function hasHintToken(key) {
  const lower = String(key || '').toLowerCase();
  return KEY_HINT_TOKENS.some((t) => lower.includes(t));
}

function looksLikeNamedSecretPair({ key, parent }) {
  // typische n8n Struktur: { name: "Authorization", value: "Bearer ..." }
  if (key !== 'value') return false;
  if (!parent || typeof parent !== 'object') return false;
  const name = parent.name;
  if (!name) return false;
  return looksSecretLikeKey(name);
}

export function shouldExtractStringField({ nodeType, key, keyPath, value, minLen, parent }) {
  if (!isString(value)) return false;
  if (!key) return false;
  if (looksSecretLikeKey(key)) return false;
  if (Array.isArray(keyPath) && keyPath.some((seg) => looksSecretLikeKey(seg))) return false;
  if (looksLikeNamedSecretPair({ key, parent })) return false;

  if (ALWAYS_EXTRACT_KEYS.has(key)) return true;

  const text = String(value);
  const longEnough = text.length >= minLen;
  const multiline = hasNewlines(text);

  if (nodeType === 'n8n-nodes-base.code' && (key === 'code' || key === 'jsCode')) return true;
  if (nodeType === 'n8n-nodes-base.stickyNote' && key === 'content') return true;
  if (String(nodeType || '').includes('langchain') && (key === 'text' || key === 'prompt')) return multiline || longEnough;

  if (MARKDOWN_LIKE_KEYS.has(key)) return multiline && longEnough;

  if (hasHintToken(key)) return multiline || longEnough;

  return false;
}

export function getFieldExportMeta({ key, value }) {
  const ext = chooseExtension({ key, value });
  const baseName = key;
  return { fileBaseName: baseName, fileExtension: ext };
}


