import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

function slugify(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, '-')
    .replace(/^-+|-+$/gu, '')
    .slice(0, 80);
}

function workflowFileName({ id, name }) {
  const safeId = id ? String(id) : 'new';
  const safeName = slugify(name || 'workflow');
  return `${safeId}__${safeName}.json`;
}

export async function ensureWorkflowsDir(workflowsDir) {
  await mkdir(workflowsDir, { recursive: true });
}

export async function writeWorkflowFile({ workflowsDir, workflow }) {
  await ensureWorkflowsDir(workflowsDir);
  const fileName = workflowFileName({ id: workflow.id, name: workflow.name });
  const targetPath = path.join(workflowsDir, fileName);
  const json = JSON.stringify(workflow, null, 2) + '\n';
  await writeFile(targetPath, json, 'utf8');
  return targetPath;
}

export async function listWorkflowJsonFiles(workflowsDir) {
  await ensureWorkflowsDir(workflowsDir);
  const entries = await readdir(workflowsDir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => path.join(workflowsDir, entry.name))
    .sort((a, b) => a.localeCompare(b));
}

export async function readWorkflowFromFile(filePath) {
  const content = await readFile(filePath, 'utf8');
  const workflow = JSON.parse(content);
  return workflow;
}


