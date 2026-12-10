/** Same-origin API client. Sends the CSRF token on mutations; never stores business data in the browser. */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: any) {
    super(message);
  }
}
let csrf = '';
export const setCsrf = (t: string) => (csrf = t);
let onUnauthenticated: () => void = () => undefined;
export const setUnauthenticatedHandler = (fn: () => void) => (onUnauthenticated = fn);

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; raw?: boolean } = {}): Promise<T> {
  const method = opts.method || 'GET';
  const res = await fetch(`/api/v1${path}`, {
    method,
    credentials: 'same-origin',
    headers: { ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(method !== 'GET' ? { 'x-csrf-token': csrf } : {}) },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  if (opts.raw && res.ok) return res as any;
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const e = data?.error || {};
    if (res.status === 401 && !path.startsWith('/auth/login')) onUnauthenticated();
    throw new ApiError(res.status, e.code || 'HTTP_' + res.status, e.message || `Request failed (${res.status}).`, e.details);
  }
  return data as T;
}
export const get = <T = any>(p: string) => api<T>(p);
export const post = <T = any>(p: string, body: unknown = {}) => api<T>(p, { method: 'POST', body });
export const put = <T = any>(p: string, body: unknown = {}) => api<T>(p, { method: 'PUT', body });
export const patch = <T = any>(p: string, body: unknown = {}) => api<T>(p, { method: 'PATCH', body });
export const del = <T = any>(p: string) => api<T>(p, { method: 'DELETE' });

/** Downloads an authenticated file (CSV etc.) through fetch so cookies apply. */
export async function download(path: string, filename: string) {
  const res = await api<Response>(path, { raw: true });
  const blob = await res.blob();
  saveBlob(blob, filename);
}
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Private upload: signed URL from the API, direct PUT to storage, then server-side verification. */
export async function uploadFile(file: File, purpose: 'receipt' | 'resume' | 'document' | 'case' | 'logo' | 'work_report' | 'exit') {
  const init = await post<{ fileId: string; uploadUrl: string; headers: Record<string, string> }>('/files/upload-url', { purpose, filename: file.name, contentType: file.type, size: file.size });
  const put = await fetch(init.uploadUrl, { method: 'PUT', headers: init.headers, body: file });
  if (!put.ok) throw new ApiError(put.status, 'UPLOAD_FAILED', 'The file could not be uploaded to storage.');
  await post(`/files/${init.fileId}/complete`);
  return init.fileId;
}
export async function openFile(fileId: string) {
  const r = await get<{ url: string }>(`/files/${fileId}/download`);
  window.location.assign(r.url);
}
