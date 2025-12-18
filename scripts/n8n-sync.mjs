#!/usr/bin/env node
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

import { loadEnv } from './lib/env.mjs';
import { httpJson } from './lib/http.mjs';
import { listWorkflowJsonFiles, readWorkflowFromFile, writeWorkflowFile } from './lib/workflowFiles.mjs';
import { toUpsertPayload } from './lib/workflowPayload.mjs';
import { resolveWorkflowFileArg, selectWorkflowFileInteractively } from './lib/workflowSelect.mjs';

function parseArgs(argv) {
  const options = {
    activeOnly: false,
    clean: false,
    dryRun: false,
    preserveActive: true,
    help: false,
    interactive: false,
    file: null,
    fileFlagUsed: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--active') options.activeOnly = true;
    else if (arg === '--clean') options.clean = true;
    else if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--allow-active-change') options.preserveActive = false;
    else if (arg === '--interactive' || arg === '--select') options.interactive = true;
    else if (arg === '--file' || arg === '--workflow-file') {
      options.fileFlagUsed = true;
      options.file = argv[i + 1] ?? '';
      i += 1;
    }
    else if (arg === '--help' || arg === '-h') options.help = true;
  }

  return options;
}

function printHelp() {
  console.log(`
n8n Workflow Sync

Usage:
  node ./scripts/n8n-sync.mjs pull [--active] [--clean]
  node ./scripts/n8n-sync.mjs push [--dry-run] [--allow-active-change] [--interactive|--select] [--file <path>]

Env:
  N8N_BASE_URL   z.B. https://n8n.example.com
  N8N_API_KEY    API Key aus n8n (Settings -> n8n API)
  N8N_WORKFLOWS_DIR (optional) default: workflows

Hinweise:
  - push ändert standardmäßig NICHT den Active-Status (Sicherheit).
  - Hinweis: In vielen n8n-Versionen ist "active" bei PUT/POST read-only; dann wird --allow-active-change ignoriert.
  - pull --clean löscht bestehende *.json Dateien im Workflows-Ordner vor dem Pull.
  - push --interactive zeigt eine Liste der lokalen Workflow-Dateien und pusht genau eine Auswahl.
  - push --file pusht genau eine angegebene Datei (absolut, relativ oder nur Dateiname im Workflows-Ordner).
`);
}

function joinUrl(baseUrl, pathname, searchParams) {
  const url = new URL(baseUrl);
  const basePath = url.pathname && url.pathname !== '/' ? url.pathname.replace(/\/$/u, '') : '';
  const extraPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  url.pathname = `${basePath}${extraPath}`;
  if (searchParams) {
    for (const [key, value] of Object.entries(searchParams)) {
      if (value === undefined || value === null) continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function isAdditionalPropertiesError(error) {
  const message = String(error?.message || '');
  return message.includes('additional properties');
}

async function httpJsonWithAdditionalPropertiesFallback({ method, url, apiKey, body, fallbackBody }) {
  try {
    return await httpJson({ method, url, apiKey, body });
  } catch (error) {
    if (!fallbackBody || !isAdditionalPropertiesError(error)) throw error;
    return await httpJson({ method, url, apiKey, body: fallbackBody });
  }
}

async function safeUnlink(filePath) {
  try {
    await unlink(filePath);
  } catch {
    // ignore
  }
}

async function maybeCleanWorkflowsDir({ workflowsDir, clean }) {
  if (!clean) return;
  const existingFiles = await listWorkflowJsonFiles(workflowsDir);
  await Promise.all(existingFiles.map((filePath) => safeUnlink(filePath)));
}

async function pullWorkflows({ baseUrl, apiKey, workflowsDir, activeOnly, clean }) {
  await maybeCleanWorkflowsDir({ workflowsDir, clean });
  const listUrl = joinUrl(baseUrl, '/api/v1/workflows', activeOnly ? { active: true } : undefined);
  const list = await httpJson({ method: 'GET', url: listUrl, apiKey });
  const workflows = Array.isArray(list?.data) ? list.data : Array.isArray(list) ? list : [];

  const savedFiles = [];
  for (const workflow of workflows) {
    const detailsUrl = joinUrl(baseUrl, `/api/v1/workflows/${workflow.id}`);
    const details = await httpJson({ method: 'GET', url: detailsUrl, apiKey });
    const filePath = await writeWorkflowFile({ workflowsDir, workflow: details });
    savedFiles.push(filePath);
  }

  console.log(`Pulled: ${savedFiles.length} Workflows -> ${workflowsDir}`);
}

async function pushWorkflows({ baseUrl, apiKey, workflowsDir, dryRun, preserveActive, targetFiles }) {
  const files = Array.isArray(targetFiles) && targetFiles.length > 0 ? targetFiles : await listWorkflowJsonFiles(workflowsDir);
  if (files.length === 0) {
    console.log(`Keine Workflow-Dateien gefunden in: ${workflowsDir}`);
    return;
  }

  if (!preserveActive) {
    console.log('Hinweis: --allow-active-change ist in dieser n8n-API ggf. nicht über PUT/POST möglich (active read-only).');
  }

  let updated = 0;
  let created = 0;

  for (const filePath of files) {
    const workflowFromFile = await readWorkflowFromFile(filePath);
    const hasId = workflowFromFile?.id !== undefined && workflowFromFile?.id !== null && String(workflowFromFile.id).trim() !== '';

    if (!hasId) {
      const createUrl = joinUrl(baseUrl, '/api/v1/workflows');
      const payload = toUpsertPayload({ workflowFromFile, preserveActive: false, mode: 'extended' });
      const fallbackPayload = toUpsertPayload({ workflowFromFile, preserveActive: false, mode: 'minimal' });

      if (dryRun) {
        console.log(`[dry-run] POST ${createUrl} <- ${path.basename(filePath)}`);
        continue;
      }

      const createdWorkflow = await httpJsonWithAdditionalPropertiesFallback({
        method: 'POST',
        url: createUrl,
        apiKey,
        body: payload,
        fallbackBody: fallbackPayload,
      });
      const newPath = await writeWorkflowFile({ workflowsDir, workflow: createdWorkflow });
      if (newPath !== filePath) await safeUnlink(filePath);
      created += 1;
      continue;
    }

    const workflowId = String(workflowFromFile.id);
    const updateUrl = joinUrl(baseUrl, `/api/v1/workflows/${workflowId}`);
    const payload = toUpsertPayload({
      workflowFromFile,
      preserveActive,
      mode: 'extended',
    });
    const fallbackPayload = toUpsertPayload({
      workflowFromFile,
      preserveActive,
      mode: 'minimal',
    });

    if (dryRun) {
      console.log(`[dry-run] PUT ${updateUrl} <- ${path.basename(filePath)}`);
      continue;
    }

    const updatedWorkflow = await httpJsonWithAdditionalPropertiesFallback({
      method: 'PUT',
      url: updateUrl,
      apiKey,
      body: payload,
      fallbackBody: fallbackPayload,
    });
    const newPath = await writeWorkflowFile({ workflowsDir, workflow: updatedWorkflow });
    if (newPath !== filePath) await safeUnlink(filePath);
    updated += 1;
  }

  console.log(`Pushed: updated=${updated}, created=${created} (dir: ${workflowsDir})`);
}

async function resolvePushTargetFiles({ workflowsDir, interactive, file }) {
  const resolvedFile = resolveWorkflowFileArg({ workflowsDir, fileArg: file });
  if (resolvedFile) return [resolvedFile];
  if (file !== null) {
    throw new Error('Argument fehlt oder ist leer: --file <pfad>');
  }
  if (interactive) return [await selectWorkflowFileInteractively({ workflowsDir })];
  return null;
}

async function main() {
  const [, , command, ...rest] = process.argv;
  const helpAsCommand = command === '--help' || command === '-h';
  const options = parseArgs(helpAsCommand ? [] : rest);

  if (helpAsCommand || options.help || !command || !['pull', 'push'].includes(command)) {
    printHelp();
    process.exit(helpAsCommand || options.help || !command ? 0 : 1);
  }

  const { baseUrl, apiKey, workflowsDir } = await loadEnv();

  if (command === 'pull') {
    await pullWorkflows({ baseUrl, apiKey, workflowsDir, activeOnly: options.activeOnly, clean: options.clean });
  }

  if (command === 'push') {
    const targetFiles = await resolvePushTargetFiles({ workflowsDir, interactive: options.interactive, file: options.fileFlagUsed ? options.file : null });
    await pushWorkflows({ baseUrl, apiKey, workflowsDir, dryRun: options.dryRun, preserveActive: options.preserveActive, targetFiles });
  }
}

main().catch((error) => {
  console.error(error?.stack || String(error));
  process.exit(1);
});


