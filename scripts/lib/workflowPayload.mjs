const allowedWorkflowKeysExtended = new Set([
  'name',
  'nodes',
  'connections',
  'settings',
  'staticData',
  'pinData',
  'tags',
]);

const allowedWorkflowKeysMinimal = new Set([
  'name',
  'nodes',
  'connections',
  'settings',
]);

function pickAllowedKeys(source, allowedKeys) {
  const payload = {};
  for (const [key, value] of Object.entries(source || {})) {
    if (allowedKeys.has(key)) payload[key] = value;
  }
  return payload;
}

export function toUpsertPayload({ workflowFromFile, preserveActive, activeFromRemote, mode = 'extended' }) {
  const allowedKeys = mode === 'minimal' ? allowedWorkflowKeysMinimal : allowedWorkflowKeysExtended;
  const payload = pickAllowedKeys(workflowFromFile, allowedKeys);

  return payload;
}


