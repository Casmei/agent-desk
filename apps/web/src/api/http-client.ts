const baseUrl = import.meta.env.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`The API answered ${status}`);
    this.status = status;
  }
}

// The session goes in the http-only access_token cookie, which the browser
// sends on its own to the same domain.
export const httpClient = async <T>(
  url: string,
  options: RequestInit,
): Promise<T> => {
  const response = await fetch(`${baseUrl}${url}`, options);
  if (!response.ok) throw new ApiError(response.status);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
};
