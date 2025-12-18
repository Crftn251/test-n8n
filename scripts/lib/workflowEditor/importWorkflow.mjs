import path from 'node:path';

import { readWorkflowFromFile } from '../workflowFiles.mjs';
import { readJsonFile, readTextFile, writeTextFile } from './fsHelpers.mjs';
import { getAtPath, setAtPath } from './jsonPath.mjs';
import { sha256Utf8 } from './sha256.mjs';

function safeBasenameNoExt(filePath) {
  const base = path.basename(filePath);
  return base.endsWith('.json') ? base.slice(0, -'.json'.length) : base;
}

function buildEditorDir({ workflowFilePath, editorRootDir }) {
  const stem = safeBasenameNoExt(workflowFilePath);
  return path.join(editorRootDir, stem);
}

function findNodeById(workflow, nodeId) {
  const nodes = Array.isArray(workflow?.nodes) ? workflow.nodes : [];
  return nodes.find((n) => String(n?.id || '') === String(nodeId || '')) || null;
}

function formatPath(pathSegments) {
  return Array.isArray(pathSegments) ? pathSegments.join('.') : String(pathSegments || '');
}

export async function importWorkflowFromEditorDir({ workflowFilePath, editorRootDir, dryRun, force }) {
  const editorDir = buildEditorDir({ workflowFilePath, editorRootDir });
  const manifestPath = path.join(editorDir, 'manifest.json');
  const manifest = await readJsonFile(manifestPath);

  const workflow = await readWorkflowFromFile(workflowFilePath);

  const extracted = Array.isArray(manifest?.extracted) ? manifest.extracted : [];
  let updatedFieldCount = 0;

  for (const entry of extracted) {
    const node = findNodeById(workflow, entry.nodeId);
    if (!node) {
      throw new Error(`Node nicht gefunden (id=${entry.nodeId}) für ${entry.fileRelPath}`);
    }

    const currentValue = getAtPath(node, entry.pathSegments);
    const currentText = currentValue === undefined || currentValue === null ? '' : String(currentValue);

    const fileAbsPath = path.join(editorDir, entry.fileRelPath);
    const fileText = await readTextFile(fileAbsPath);
    const newText = entry?.wrap?.prefix ? `${entry.wrap.prefix}${fileText}` : fileText;

    const currentHash = sha256Utf8(currentText);
    const expectedHash = String(entry.originalSha256 || '');
    if (!force && expectedHash && currentHash !== expectedHash) {
      // Falls Editor-Inhalt ohnehin identisch zum aktuellen Workflow-Wert ist, ist das harmlos
      // (z.B. weil vorher schon ein Import stattgefunden hat und nur das Manifest veraltet ist).
      if (newText !== currentText) {
        throw new Error(
          `Drift erkannt bei node="${entry.nodeName}" (${entry.nodeId}) path="${formatPath(entry.pathSegments)}".\n` +
          `Aktuell-Hash != Manifest-Hash und Editor-Inhalt unterscheidet sich vom aktuellen Wert.\n` +
          `Nutze --force, wenn du bewusst überschreiben willst.`,
        );
      }
    }

    if (newText !== currentText) {
      updatedFieldCount += 1;
      if (!dryRun) setAtPath(node, entry.pathSegments, newText);
    }
  }

  if (!dryRun) {
    // Wir schreiben direkt in dieselbe Datei zurück (kein Rename), damit Make/Push unverändert bleibt.
    const json = JSON.stringify(workflow, null, 2) + '\n';
    await writeTextFile(workflowFilePath, json);
  }

  return { workflowFilePath, updatedFieldCount };
}


