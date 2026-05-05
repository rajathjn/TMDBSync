import { TMDB_BASE_URL, TMDB_V3_API_KEY } from './keys';

export async function createRequestToken(): Promise<string> {
  const url = `${TMDB_BASE_URL}/authentication/token/new?api_key=${TMDB_V3_API_KEY}`;
  const resp = await fetch(url);
  const data = await resp.json();
  if (!data.success) throw new Error(data.status_message || 'Failed to create request token');
  return data.request_token;
}

export function getApprovalUrl(requestToken: string, redirectTo?: string): string {
  let url = `https://www.themoviedb.org/authenticate/${requestToken}`;
  if (redirectTo) {
    url += `?redirect_to=${encodeURIComponent(redirectTo)}`;
  }
  return url;
}

export async function createSession(requestToken: string): Promise<string> {
  const url = `${TMDB_BASE_URL}/authentication/session/new?api_key=${TMDB_V3_API_KEY}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ request_token: requestToken }),
  });
  const data = await resp.json();
  if (!data.success) throw new Error(data.status_message || 'Failed to create session');
  return data.session_id;
}

export async function deleteSession(sessionId: string): Promise<boolean> {
  const url = `${TMDB_BASE_URL}/authentication/session?api_key=${TMDB_V3_API_KEY}`;
  const resp = await fetch(url, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId }),
  });
  const data = await resp.json();
  return data.success === true;
}

export async function fetchAccountDetails(sessionId: string): Promise<{
  id: number;
  username: string;
  name: string;
  avatar: string;
}> {
  const url = `${TMDB_BASE_URL}/account?api_key=${TMDB_V3_API_KEY}&session_id=${sessionId}`;
  const resp = await fetch(url);
  const data = await resp.json();

  let avatar = '';
  if (data.avatar?.tmdb?.avatar_path) {
    avatar = `https://image.tmdb.org/t/p/w185${data.avatar.tmdb.avatar_path}`;
  } else if (data.avatar?.gravatar?.hash) {
    avatar = `https://www.gravatar.com/avatar/${data.avatar.gravatar.hash}?s=185`;
  }

  return {
    id: data.id,
    username: data.username,
    name: data.name || data.username,
    avatar,
  };
}

export async function startAuthFlow(): Promise<void> {
  const requestToken = await createRequestToken();

  // Store the request token temporarily so we can exchange it after approval
  await api.storage.set('tmdbRequestToken', requestToken);

  // Open TMDB approval page in a new tab
  const approvalUrl = getApprovalUrl(requestToken);

  if (typeof chrome !== 'undefined' && chrome.tabs) {
    chrome.tabs.create({ url: approvalUrl });
  } else {
    window.open(approvalUrl, '_blank');
  }
}

export async function completeAuthFlow(): Promise<{
  sessionId: string;
  account: { id: number; username: string; name: string; avatar: string };
}> {
  const requestToken = await api.storage.get('tmdbRequestToken');
  if (!requestToken) throw new Error('No pending request token found');

  // Clear the request token immediately — it's single-use
  await api.storage.set('tmdbRequestToken', '');

  const sessionId = await createSession(requestToken);
  const account = await fetchAccountDetails(sessionId);

  // Store session and account info
  await api.storage.set('tmdbSessionId', sessionId);
  await api.storage.set('tmdbAccountId', account.id);
  await api.storage.set('tmdbUsername', account.username);

  return { sessionId, account };
}

export async function logout(): Promise<void> {
  const sessionId = await api.storage.get('tmdbSessionId');
  if (sessionId) {
    try {
      await deleteSession(sessionId);
    } catch {
      // Ignore errors during logout
    }
  }
  await api.storage.set('tmdbSessionId', '');
  await api.storage.set('tmdbAccountId', 0);
  await api.storage.set('tmdbUsername', '');
}
