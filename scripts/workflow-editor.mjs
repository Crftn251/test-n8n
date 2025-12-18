#!/usr/bin/env node
import path from 'node:path';
import process from 'node:process';

import { loadWorkflowsDirOnly } from './lib/env.mjs';
import { resolveWorkflowFileArg, selectWorkflowFileInteractively, selectWorkflowFilesInteractivelyMulti } from './lib/workflowSelect.mjs';
import { exportWorkflowToEditorDir } from './lib/workflowEditor/exportWorkflow.mjs';
import { importWorkflowFromEditorDir } from './lib/workflowEditor/importWorkflow.mjs';

function parseArgs(argv) {
  const options = {
    interactive: false,
    multi: false,
    file: null,
    fileFlagUsed: false,
    editorRootDir: null,
    minLen: 160,
    dryRun: false,
    force: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--interactive' || arg === '--select') options.interactive = true;
    else if (arg === '--multi') options.multi = true;
    else if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--force') options.force = true;
    else if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg === '--min-len') {
      options.minLen = Number(argv[i + 1] ?? '');
      i += 1;
    }
    else if (arg === '--editor-root' || arg === '--out-dir') {
      options.editorRootDir = String(argv[i + 1] ?? '').trim();
      i += 1;
    }
    else if (arg === '--file' || arg === '--workflow-file') {
      options.fileFlagUsed = true;
      options.file = argv[i + 1] ?? '';
      i += 1;
    }
  }

  return options;
}

function printHelp() {
  console.log(`
n8n Workflow Editor (Export / Import)

Ziel:
  Große String-Felder (Prompts/Code/Schema/StickyNotes) werden in echte Dateien
  ausgelagert, damit Cursor nicht an der großen JSON stirbt.

Usage:
  node ./scripts/workflow-editor.mjs export [--interactive|--select] [--file <path>] [--editor-root <dir>] [--min-len <n>]
  node ./scripts/workflow-editor.mjs import [--interactive|--select] [--multi] [--file <path>] [--editor-root <dir>] [--dry-run] [--force]

Hinweise:
  - Export/Import verändert NUR ausgewählte Felder (z.B. Code/Prompt/Schema).
    Credentials/Secrets werden NICHT exportiert und beim Import nicht angerührt.
  - Default Editor-Root: ./workflow_editor (oder env: N8N_WORKFLOW_EDITOR_DIR)
  - Default workflows dir: ./workflows (oder env: N8N_WORKFLOWS_DIR)

Beispiele:
  make wf-export
  make wf-import WORKFLOW=workflows/<datei>.json
`);
}

async function resolveTargetWorkflowFiles({ workflowsDir, interactive, multi, file }) {
  const resolvedFile = resolveWorkflowFileArg({ workflowsDir, fileArg: file });
  if (resolvedFile) return [resolvedFile];
  if (file !== null) throw new Error('Argument fehlt oder ist leer: --file <pfad>');
  if (interactive && multi) return await selectWorkflowFilesInteractivelyMulti({ workflowsDir });
  if (interactive) return [await selectWorkflowFileInteractively({ workflowsDir })];
  throw new Error('Kein Workflow gewählt. Nutze --interactive oder --file <pfad>.');
}

function resolveEditorRootDir(explicitEditorRootDir) {
  const raw = explicitEditorRootDir || process.env.N8N_WORKFLOW_EDITOR_DIR || 'workflow_editor';
  if (path.isAbsolute(raw)) return raw;
  return path.resolve(process.cwd(), raw);
}

async function main() {
  const [, , command, ...rest] = process.argv;
  const helpAsCommand = command === '--help' || command === '-h';
  const options = parseArgs(helpAsCommand ? [] : rest);

  if (helpAsCommand || options.help || !command || !['export', 'import'].includes(command)) {
    printHelp();
    process.exit(helpAsCommand || options.help || !command ? 0 : 1);
  }

  const { workflowsDir } = await loadWorkflowsDirOnly();
  const editorRootDir = resolveEditorRootDir(options.editorRootDir);
  const files = await resolveTargetWorkflowFiles({
    workflowsDir,
    interactive: options.interactive,
    multi: options.multi,
    file: options.fileFlagUsed ? options.file : null,
  });

  if (command === 'export') {
    if (files.length !== 1) {
      throw new Error('Export unterstützt aktuell nur genau eine Workflow-Datei. Nutze ohne --multi oder gib --file an.');
    }
    const result = await exportWorkflowToEditorDir({ workflowFilePath: files[0], editorRootDir, minLen: options.minLen });
    console.log(`Export OK -> ${result.editorDir}`);
  }

  if (command === 'import') {
    let totalUpdated = 0;
    for (const workflowFilePath of files) {
      const result = await importWorkflowFromEditorDir({
        workflowFilePath,
        editorRootDir,
        dryRun: options.dryRun,
        force: options.force,
      });
      totalUpdated += result.updatedFieldCount;
      if (options.dryRun) {
        console.log(`[dry-run] Würde ${result.updatedFieldCount} Felder aktualisieren in: ${result.workflowFilePath}`);
      } else {
        console.log(`Import OK: updated=${result.updatedFieldCount} -> ${result.workflowFilePath}`);
      }
    }
    if (files.length > 1) {
      console.log(`Summe: Workflows=${files.length}, updatedFields=${totalUpdated}${options.dryRun ? ' [dry-run]' : ''}`);
    }
  }
}

main().catch((error) => {
  console.error(error?.stack || String(error));
  process.exit(1);
});


