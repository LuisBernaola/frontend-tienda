const rawApi = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').trim().replace(/\/+$/, '');
export const API = rawApi.endsWith('/api') ? rawApi : `${rawApi}/api`;
export const UPLOADS = (process.env.NEXT_PUBLIC_UPLOADS_URL || 'http://localhost:3001').trim().replace(/\/+$/, '');

export function imgUrl(imagen, fallback = '') {
  if (!imagen) return fallback;
  if (/^https?:\/\//i.test(imagen)) return imagen;
  const clean = String(imagen).replace(/^\/+/, '');
  return clean.startsWith('uploads/') ? `${UPLOADS}/${clean}` : `${UPLOADS}/uploads/${clean}`;
}

export function getToken() {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem('de_token') || '';
}

export async function api(path, options = {}) {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {})
  };

  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const res = await fetch(`${API}${normalizedPath}`, {
    ...options,
    headers,
    cache: 'no-store'
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const err = new Error(data.message || data.error || `Error ${res.status}`);
    err.status = res.status;
    throw err;
  }

  return data;
}

export const money = (n) =>
  new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN'
  }).format(Number(n || 0));