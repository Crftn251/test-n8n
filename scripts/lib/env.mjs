import { readFile } from 'node:fs/promises';

function parseEnvLine(line) {
  const trimmedLine = line.trim();
  if (!trimmedLine || trimmedLine.startsWith('#')) return null;

  const equalsIndex = trimmedLine.indexOf('=');
  if (equalsIndex <= 0) return null;

  const rawKey = trimmedLine.slice(0, equalsIndex).trim();
  const rawValue = trimmedLine.slice(equalsIndex + 1).trim();

  const unquotedValue = rawValue.startsWith('"') && rawValue.endsWith('"')
    ? rawValue.slice(1, -1)
    : rawValue.startsWith("'") && rawValue.endsWith("'")
      ? rawValue.slice(1, -1)
      : rawValue;

  return { key: rawKey, value: unquotedValue };
}

async function readDotEnvFile(dotEnvPath) {
  try {
    const content = await readFile(dotEnvPath, 'utf8');
    return content
      .split(/\r?\n/u)
      .map(parseEnvLine)
      .filter(Boolean);
  } catch {
    return [];
  }
}

function requireEnv(value, name) {
  if (!value) {
    throw new Error(`Fehlende Umgebungsvariable: ${name}`);
  }
  return value;
}

export async function loadEnv({ dotEnvPath = new URL('../../.env', import.meta.url) } = {}) {
  const fromFile = await readDotEnvFile(dotEnvPath);
  for (const { key, value } of fromFile) {
    if (!process.env[key]) process.env[key] = value;
  }

  const rawBaseUrl = requireEnv(process.env.N8N_BASE_URL, 'N8N_BASE_URL').trim();
  const baseUrl = rawBaseUrl.endsWith('/') ? rawBaseUrl.slice(0, -1) : rawBaseUrl;
  const apiKey = requireEnv(process.env.N8N_API_KEY, 'N8N_API_KEY').trim();
  const workflowsDir = (process.env.N8N_WORKFLOWS_DIR || 'workflows').trim();

  return { baseUrl, apiKey, workflowsDir };
}

export async function loadWorkflowsDirOnly({ dotEnvPath = new URL('../../.env', import.meta.url) } = {}) {
  const fromFile = await readDotEnvFile(dotEnvPath);
  for (const { key, value } of fromFile) {
    if (!process.env[key]) process.env[key] = value;
  }

  const workflowsDir = (process.env.N8N_WORKFLOWS_DIR || 'workflows').trim();
  return { workflowsDir };
}


