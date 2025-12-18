import path from 'node:path';

import { readWorkflowFromFile } from '../workflowFiles.mjs';
import { ensureDir, writeJsonFile, writeTextFile } from './fsHelpers.mjs';
import { MANIFEST_SCHEMA_VERSION, DEFAULT_MIN_LEN } from './constants.mjs';
import { shouldExtractStringField, getFieldExportMeta } from './extractRules.mjs';
import { slugify } from './slugify.mjs';
import { sha256Utf8 } from './sha256.mjs';

function safeBasenameNoExt(filePath) {
  const base = path.basename(filePath);
  return base.endsWith('.json') ? base.slice(0, -'.json'.length) : base;
}

function buildNodeDirName(node) {
  const name = slugify(node?.name || 'node');
  const id = String(node?.id || 'unknown');
  return `${name}__${id}`;
}

function collectExtractablesFromNode({ node, minLen }) {
  const nodeType = node?.type;
  const params = node?.parameters && typeof node.parameters === 'object' ? node.parameters : {};
  const result = [];

  function shouldStripEqualsPrefix({ key, text }) {
    if (key !== 'jsonBody') return false;
    const trimmed = String(text ?? '').trimStart();
    return trimmed.startsWith('={');
  }

  function walk(current, pathSegments, parent) {
    if (typeof current === 'string' || current instanceof String) {
      const key = String(pathSegments[pathSegments.length - 1] ?? '');
      const keyPath = pathSegments.filter((seg) => typeof seg === 'string');
      if (!shouldExtractStringField({ nodeType, key, keyPath, value: current, minLen, parent })) return;

      const original = String(current);
      const stripEquals = shouldStripEqualsPrefix({ key, text: original });
      const content = stripEquals ? original.replace(/^\s*=/u, (m) => m.replace('=', '')) : original;

      const { fileBaseName, fileExtension } = getFieldExportMeta({ key, value: content });
      result.push({
        key,
        pathSegments: ['parameters', ...pathSegments],
        fileBaseName,
        fileExtension,
        content,
        originalSha256: sha256Utf8(original),
        wrap: stripEquals ? { prefix: '=' } : null,
      });
      return;
    }

    if (!current || typeof current !== 'object') return;
    if (Array.isArray(current)) {
      for (let i = 0; i < current.length; i += 1) {
        walk(current[i], [...pathSegments, i], current);
      }
      return;
    }

    for (const [k, v] of Object.entries(current)) {
      walk(v, [...pathSegments, k], current);
    }
  }

  walk(params, [], null);

  return result;
}

function shortHash(value) {
  return sha256Utf8(value).slice(0, 8);
}

function buildFieldFileName({ key, pathSegments, fileExtension }) {
  // Backwards compatible für die üblichen Top-Level Keys: parameters.<key>
  const isTopLevel = Array.isArray(pathSegments) && pathSegments.length === 2 && pathSegments[0] === 'parameters' && pathSegments[1] === key;
  if (isTopLevel) return `${key}.${fileExtension}`;
  const hash = shortHash(JSON.stringify(pathSegments));
  return `${key}__${hash}.${fileExtension}`;
}

function buildManifest({ workflowFilePath, editorDir, workflow, extractedEntries, minLen }) {
  return {
    schemaVersion: MANIFEST_SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    workflow: {
      id: workflow?.id ?? null,
      name: workflow?.name ?? null,
      filePath: workflowFilePath,
    },
    editorDir,
    options: { minLen },
    extracted: extractedEntries.map((e) => ({
      nodeId: e.nodeId,
      nodeName: e.nodeName,
      nodeType: e.nodeType,
      pathSegments: e.pathSegments,
      fileRelPath: e.fileRelPath,
      originalSha256: e.originalSha256,
      wrap: e.wrap || null,
    })),
  };
}

function buildEditorReadme({ workflow }) {
  const workflowName = workflow?.name ? String(workflow.name) : '(ohne Name)';
  const workflowId = workflow?.id ? String(workflow.id) : 'unknown';
  return `# Workflow Editor

Workflow: **${workflowName}** (id: \`${workflowId}\`)

## Wie bearbeiten?

- In \`nodes/**/\` liegen die ausgelagerten Felder als echte Dateien (\`.md\`, \`.js\`, \`.json\`).
- Die Zuordnung passiert über \`manifest.json\` (nicht manuell ändern).

## Wie zurück mergen?

\`\`\`bash
make wf-import WORKFLOW=workflows/<datei>.json
\`\`\`
`;
}

export async function exportWorkflowToEditorDir({ workflowFilePath, editorRootDir, minLen = DEFAULT_MIN_LEN }) {
  const workflow = await readWorkflowFromFile(workflowFilePath);
  const stem = safeBasenameNoExt(workflowFilePath);
  const editorDir = path.join(editorRootDir, stem);
  const nodesDir = path.join(editorDir, 'nodes');

  await ensureDir(nodesDir);

  const extractedEntries = [];
  const nodeIndex = [];

  const nodes = Array.isArray(workflow?.nodes) ? workflow.nodes : [];
  for (const node of nodes) {
    const nodeDirName = buildNodeDirName(node);
    const nodeDir = path.join(nodesDir, nodeDirName);
    const extractables = collectExtractablesFromNode({ node, minLen });

    nodeIndex.push({
      id: node?.id ?? null,
      name: node?.name ?? null,
      type: node?.type ?? null,
      extractedKeys: extractables.map((x) => x.key),
      extractedFiles: [],
      nodeDir: path.relative(editorDir, nodeDir),
    });

    if (extractables.length === 0) continue;
    await ensureDir(nodeDir);

    for (const field of extractables) {
      const fileName = buildFieldFileName({
        key: field.fileBaseName,
        pathSegments: field.pathSegments,
        fileExtension: field.fileExtension,
      });
      const fileRelPath = path.join('nodes', nodeDirName, fileName);
      const fileAbsPath = path.join(editorDir, fileRelPath);
      await writeTextFile(fileAbsPath, field.content);
      nodeIndex[nodeIndex.length - 1].extractedFiles.push(fileName);

      extractedEntries.push({
        nodeId: String(node?.id || ''),
        nodeName: String(node?.name || ''),
        nodeType: String(node?.type || ''),
        pathSegments: field.pathSegments,
        fileRelPath,
        originalSha256: field.originalSha256,
        wrap: field.wrap,
      });
    }
  }

  await writeJsonFile(path.join(editorDir, 'nodes', 'index.json'), nodeIndex);
  await writeTextFile(path.join(editorDir, 'README.md'), buildEditorReadme({ workflow }));

  const manifest = buildManifest({
    workflowFilePath,
    editorDir,
    workflow,
    extractedEntries,
    minLen,
  });
  await writeJsonFile(path.join(editorDir, 'manifest.json'), manifest);

  return { editorDir, extractedFieldCount: extractedEntries.length };
}


