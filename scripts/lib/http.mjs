function toJsonSafe(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function readErrorBody(response) {
  const text = await response.text();
  const json = toJsonSafe(text);
  return { text, json };
}

export async function httpJson({ method, url, apiKey, body }) {
  const response = await fetch(url, {
    method,
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'X-N8N-API-KEY': apiKey,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const { text, json } = await readErrorBody(response);
    const details = json ? JSON.stringify(json) : text;
    throw new Error(`HTTP ${response.status} ${response.statusText} für ${method} ${url}\n${details}`);
  }

  return await response.json();
}


