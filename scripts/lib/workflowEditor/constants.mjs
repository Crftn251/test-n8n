export const MANIFEST_SCHEMA_VERSION = 1;

export const DEFAULT_MIN_LEN = 160;

export const ALWAYS_EXTRACT_KEYS = new Set([
  'jsCode',
  'functionCode',
  'pythonCode',
  'inputSchema',
  'jsonBody',
]);

export const MARKDOWN_LIKE_KEYS = new Set([
  'text',
  'content',
  'prompt',
  'systemMessage',
  'instructions',
  'template',
]);

export const KEY_HINT_TOKENS = [
  'json',
  'schema',
  'code',
  'script',
  'prompt',
  'system',
  'instructions',
  'template',
];

export const SKIP_SECRET_LIKE_KEYS = [
  'authorization',
  'apiKey',
  'apikey',
  'token',
  'secret',
  'password',
  'bearer',
  'credential',
];


