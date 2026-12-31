const configuredUrl = typeof window.REVISA_API_URL === 'string' ? window.REVISA_API_URL.trim().replace(/\/$/, '') : '';
const API_BASE = configuredUrl
  ? (configuredUrl.endsWith('/api/v1') ? configuredUrl : `${configuredUrl}/api/v1`)
  : '/api/v1';

const tokenKey = 'revisa-token';
const userKey = 'revisa-user';

export const session = {
  get token() { return sessionStorage.getItem(tokenKey); },
  get user() {
    try { return JSON.parse(sessionStorage.getItem(userKey) ?? 'null'); }
    catch { return null; }
  },
  save: ({ token, user }) => {
    sessionStorage.setItem(tokenKey, token);
    sessionStorage.setItem(userKey, JSON.stringify(user));
  },
  clear: () => {
    sessionStorage.removeItem(tokenKey);
    sessionStorage.removeItem(userKey);
  }
};

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const api = async (path, { method = 'GET', body, authenticated = true, signal } = {}) => {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (authenticated && session.token) headers.Authorization = `Bearer ${session.token}`;
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      ...(signal ? { signal } : {})
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Could not reach Revisa. Check your connection and try again.', 0, 'NETWORK_ERROR');
  }
  let payload;
  try { payload = await response.json(); }
  catch { throw new ApiError('The server returned an unreadable response.', response.status, 'BAD_RESPONSE'); }
  if (!response.ok || payload.success === false) {
    const expired = response.status === 401 && authenticated && Boolean(session.token);
    if (expired) {
      session.clear();
      window.dispatchEvent(new CustomEvent('revisa:session-expired'));
    }
    throw new ApiError(payload.message ?? 'Something went wrong.', response.status, payload.error?.code);
  }
  return payload.data;
};

export const apiBaseUrl = API_BASE;
