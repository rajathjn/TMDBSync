import { TMDB_BASE_URL, TMDB_V3_API_KEY, TMDB_V4_READ_TOKEN } from './keys';

let backoffMs = 0;
let backoffUntil = 0;

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function tmdbRead(endpoint: string, params: Record<string, string> = {}) {
  const now = Date.now();
  if (now < backoffUntil) {
    await sleep(backoffUntil - now);
  }

  const url = new URL(`${TMDB_BASE_URL}${endpoint}`);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));

  const response = await api.request.xhr('GET', {
    url: url.toString(),
    headers: {
      Authorization: `Bearer ${TMDB_V4_READ_TOKEN}`,
      accept: 'application/json',
    },
  });

  return handleResponse(response);
}

export async function tmdbWrite(
  endpoint: string,
  body: Record<string, any>,
  method: 'POST' | 'DELETE' = 'POST',
) {
  const now = Date.now();
  if (now < backoffUntil) {
    await sleep(backoffUntil - now);
  }

  const sessionId = await getSessionId();
  if (!sessionId) {
    throw new Error('Not authenticated with TMDB');
  }

  const url = new URL(`${TMDB_BASE_URL}${endpoint}`);
  url.searchParams.set('api_key', TMDB_V3_API_KEY);
  url.searchParams.set('session_id', sessionId);

  const response = await api.request.xhr(method, {
    url: url.toString(),
    headers: {
      'Content-Type': 'application/json;charset=utf-8',
      accept: 'application/json',
    },
    data: JSON.stringify(body),
  });

  return handleResponse(response);
}

function handleResponse(response: any) {
  const status = response.status || response.statusCode;
  const text = response.responseText || response.body;

  if (status === 429) {
    backoffMs = Math.min((backoffMs || 1000) * 2, 60000);
    backoffUntil = Date.now() + backoffMs;
    throw new Error('TMDB rate limit exceeded. Retry later.');
  }

  backoffMs = 0;

  if (status === 401) {
    throw new Error('TMDB authentication expired. Please re-authenticate.');
  }

  if (status >= 400) {
    let msg = `TMDB API error (${status})`;
    try {
      const parsed = JSON.parse(text);
      if (parsed.status_message) msg = parsed.status_message;
    } catch {
      // ignore parse errors
    }
    throw new Error(msg);
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function getSessionId(): Promise<string | null> {
  return api.storage.get('tmdbSessionId').then(v => v || null);
}

export async function getAccountId(): Promise<number | null> {
  return api.storage.get('tmdbAccountId').then(v => v || null);
}

export async function isAuthenticated(): Promise<boolean> {
  const sessionId = await getSessionId();
  return !!sessionId;
}
