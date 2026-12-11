import { apiPrefix } from '../configuration';

/** A non-2xx response. The message keeps the `Request failed: <status>` format. */
export class ApiError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export const isNotFound = (e: unknown): boolean => e instanceof ApiError && e.status === 404;

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> ?? {}),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${apiPrefix}${path}`, { ...options, headers });
  if (!res.ok) throw new ApiError(res.status, `Request failed: ${res.status}`);
  return res.json();
}

export async function apiFetchVoid(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<void> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> ?? {}),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${apiPrefix}${path}`, { ...options, headers });
  if (!res.ok) throw new ApiError(res.status, `Request failed: ${res.status}`);
}
