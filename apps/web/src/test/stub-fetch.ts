import { vi } from 'vitest';

type Route = {
  method: string;
  path: string;
  status: number;
  /** A function answers with what it returns at the time of the request. */
  body?: unknown;
};

export function stubFetch(routes: Route[]) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    const route = routes.find(
      (candidate) =>
        candidate.method === method && url.endsWith(candidate.path),
    );
    if (!route) throw new Error(`Unexpected request: ${method} ${url}`);
    const body = typeof route.body === 'function' ? route.body() : route.body;
    return new Response(body === undefined ? null : JSON.stringify(body), {
      status: route.status,
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
