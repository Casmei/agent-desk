import { adminToken } from '@/auth/admin-token';

const baseUrl = import.meta.env.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`The API answered ${status}`);
    this.status = status;
  }
}

export const httpClient = async <T>(
  url: string,
  options: RequestInit,
): Promise<T> => {
  const headers = new Headers(options.headers);
  const token = adminToken.read();
  if (token && !headers.has('x-admin-token')) {
    headers.set('x-admin-token', token);
  }

  const response = await fetch(`${baseUrl}${url}`, { ...options, headers });
  if (!response.ok) throw new ApiError(response.status);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
};
