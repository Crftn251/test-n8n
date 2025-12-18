import path from 'node:path';
import process from 'node:process';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

import { listWorkflowJsonFiles, readWorkflowFromFile } from './workflowFiles.mjs';

function formatChoiceLabel({ workflow, filePath }) {
  const fileName = path.basename(filePath);
  const workflowName = workflow?.name ? String(workflow.name) : '(ohne Name)';
  const workflowId = workflow?.id !== undefined && workflow?.id !== null && String(workflow.id).trim() !== '' ? String(workflow.id) : 'new';
  const activeLabel = workflow?.active === true ? 'active' : workflow?.active === false ? 'inactive' : 'unknown';
  return `${workflowName} [id=${workflowId}, ${activeLabel}] — ${fileName}`;
}

async function buildChoices(workflowsDir) {
  const files = await listWorkflowJsonFiles(workflowsDir);
  const workflows = await Promise.all(
    files.map(async (filePath) => {
      try {
        const workflow = await readWorkflowFromFile(filePath);
        return { filePath, workflow };
      } catch {
        return { filePath, workflow: { name: '(ungültige JSON)', id: null, active: null } };
      }
    }),
  );

  return workflows.map(({ filePath, workflow }) => ({
    filePath,
    label: formatChoiceLabel({ workflow, filePath }),
  }));
}

function parseIndex(value, max) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isInteger(num)) return null;
  if (num < 1 || num > max) return null;
  return num;
}

export function resolveWorkflowFileArg({ workflowsDir, fileArg }) {
  const raw = String(fileArg || '').trim();
  if (!raw) return null;

  if (path.isAbsolute(raw)) return raw;
  if (raw.includes('/') || raw.includes('\\')) return path.resolve(process.cwd(), raw);
  return path.join(workflowsDir, raw);
}

export async function selectWorkflowFileInteractively({ workflowsDir }) {
  if (!process.stdin.isTTY) {
    throw new Error('Interaktive Auswahl ist nur im TTY möglich. Nutze stattdessen: --file <pfad>');
  }

  const choices = await buildChoices(workflowsDir);
  if (choices.length === 0) {
    throw new Error(`Keine Workflow-Dateien gefunden in: ${workflowsDir}`);
  }

  console.log('');
  console.log('Bitte Workflow auswählen:');
  for (let i = 0; i < choices.length; i += 1) {
    console.log(`  ${i + 1}) ${choices[i].label}`);
  }

  const rl = readline.createInterface({ input, output });
  try {
    while (true) {
      const answer = await rl.question(`Auswahl (1-${choices.length}): `);
      const idx = parseIndex(answer, choices.length);
      if (idx !== null) return choices[idx - 1].filePath;
      console.log('Ungültige Auswahl. Bitte eine Zahl aus der Liste eingeben.');
    }
  } finally {
    rl.close();
  }
}

function parseIndexSet(value, max) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return null;

  const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return null;

  const indexes = new Set();

  for (const part of parts) {
    if (part.includes('-')) {
      const [rawA, rawB] = part.split('-').map((p) => p.trim());
      const a = Number(rawA);
      const b = Number(rawB);
      if (!Number.isInteger(a) || !Number.isInteger(b)) return null;
      const start = Math.min(a, b);
      const end = Math.max(a, b);
      if (start < 1 || end > max) return null;
      for (let i = start; i <= end; i += 1) indexes.add(i);
      continue;
    }

    const n = Number(part);
    if (!Number.isInteger(n) || n < 1 || n > max) return null;
    indexes.add(n);
  }

  return [...indexes].sort((a, b) => a - b);
}

export async function selectWorkflowFilesInteractivelyMulti({ workflowsDir }) {
  if (!process.stdin.isTTY) {
    throw new Error('Interaktive Auswahl ist nur im TTY möglich. Nutze stattdessen: --file <pfad>');
  }

  const choices = await buildChoices(workflowsDir);
  if (choices.length === 0) {
    throw new Error(`Keine Workflow-Dateien gefunden in: ${workflowsDir}`);
  }

  console.log('');
  console.log('Bitte Workflows auswählen (mehrere möglich):');
  for (let i = 0; i < choices.length; i += 1) {
    console.log(`  ${i + 1}) ${choices[i].label}`);
  }
  console.log('');
  console.log('Format: 1,3,5 oder 2-6 oder 1,3-5');

  const rl = readline.createInterface({ input, output });
  try {
    while (true) {
      const answer = await rl.question(`Auswahl (1-${choices.length}): `);
      const idxList = parseIndexSet(answer, choices.length);
      if (idxList && idxList.length > 0) {
        return idxList.map((idx) => choices[idx - 1].filePath);
      }
      console.log('Ungültige Auswahl. Bitte z.B. "1,3-5" eingeben.');
    }
  } finally {
    rl.close();
  }
}


