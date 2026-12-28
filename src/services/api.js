const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'https://spp-api-production.up.railway.app/api/v1').replace(/\/$/, '');
const TOKEN_KEY = 'ma-darul-ihya-access-token';

export const getAccessToken = () => window.sessionStorage.getItem(TOKEN_KEY);
export const setAccessToken = (token) => token
  ? window.sessionStorage.setItem(TOKEN_KEY, token)
  : window.sessionStorage.removeItem(TOKEN_KEY);

const FIELD_LABELS = {
  nis: 'NIS',
  name: 'Nama',
  classId: 'Kelas',
  parentWhatsapp: 'WhatsApp orang tua',
  paymentScheme: 'Skema pembayaran',
  status: 'Status',
  schoolYear: 'Tahun ajaran',
  amount: 'Nominal',
  scheme: 'Skema',
  invoiceId: 'Tagihan',
  studentId: 'Siswa',
  templateId: 'Template',
  transactionId: 'Transaksi',
  body: 'Isi pesan',
  username: 'Username',
  password: 'Password',
  displayName: 'Nama tampilan',
};

export class ApiError extends Error {
  constructor(message, { status = 0, fieldErrors = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors && typeof fieldErrors === 'object' ? fieldErrors : null;
  }
}

function formatApiErrorMessage(baseMessage, fieldErrors) {
  if (!fieldErrors || typeof fieldErrors !== 'object') return baseMessage;
  const entries = Object.entries(fieldErrors).filter(([, msg]) => typeof msg === 'string' && msg.trim());
  if (!entries.length) return baseMessage;
  const details = entries
    .map(([field, msg]) => `${FIELD_LABELS[field] || field}: ${msg}`)
    .join('; ');
  return `${baseMessage} (${details})`;
}

export async function apiRequest(path, { method = 'GET', body, auth = true, idempotencyKey } = {}) {
  const accessToken = auth ? getAccessToken() : null;
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error('Backend tidak dapat dihubungi. Periksa server dan VITE_API_BASE_URL.');
  }
  if (auth && response.status === 401) {
    if (accessToken) {
      setAccessToken(null);
      window.dispatchEvent(new Event('app:session-expired'));
    }
    throw new ApiError(accessToken ? 'Sesi login berakhir. Silakan masuk kembali.' : 'Silakan masuk untuk melanjutkan.', { status: 401 });
  }
  if (response.status === 204) return null;
  let payload;
  try { payload = await response.json(); } catch { throw new Error(`Respons API tidak valid (${response.status}).`); }
  if (!response.ok || payload?.success === false) {
    const fieldErrors = payload?.meta?.fieldErrors || payload?.errors?.fieldErrors || null;
    const baseMessage = payload?.message || `Permintaan gagal (${response.status}).`;
    throw new ApiError(formatApiErrorMessage(baseMessage, fieldErrors), {
      status: response.status,
      fieldErrors,
    });
  }
  return payload?.data;
}

export async function listAll(path) {
  const pageSize = 100;
  const first = await apiRequest(`${path}${path.includes('?') ? '&' : '?'}page=1&pageSize=${pageSize}`);
  const items = first?.items || [];
  const total = Number(first?.meta?.total || items.length);
  const pages = Math.ceil(total / pageSize);
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, index) => {
    const page = index + 2;
    return apiRequest(`${path}${path.includes('?') ? '&' : '?'}page=${page}&pageSize=${pageSize}`);
  }));
  return [...items, ...rest.flatMap((result) => result?.items || [])];
}

export const api = {
  login: (credentials) => apiRequest('/auth/login', { method: 'POST', body: credentials, auth: false }),
  me: () => apiRequest('/auth/me'),
  logout: () => apiRequest('/auth/logout', { method: 'POST' }),
  listAll,
  create: (path, body, options = {}) => apiRequest(path, { method: 'POST', body, ...options }),
  update: (path, body) => apiRequest(path, { method: 'PUT', body }),
  remove: (path) => apiRequest(path, { method: 'DELETE' }),
};
