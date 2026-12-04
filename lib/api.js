export const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
export const UPLOADS = process.env.NEXT_PUBLIC_UPLOADS_URL || 'http://localhost:3001';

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