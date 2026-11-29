import { vi } from 'vitest';

type Route = { method: string; path: string; status: number; body?: unknown };

export function stubFetch(routes: Route[]) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    const route = routes.find(
      (candidate) =>
        candidate.method === method && url.endsWith(candidate.path),
    );
    if (!route) throw new Error(`Unexpected request: ${method} ${url}`);
    return new Response(
      route.body === undefined ? null : JSON.stringify(route.body),
      { status: route.status },
    );
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
