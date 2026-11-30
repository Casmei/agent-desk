import { describe, expect, it } from 'vitest';
import { stubFetch } from '@/test/stub-fetch';
import { ApiError, httpClient } from './http-client';

describe('httpClient', () => {
  it('calls the API under /api and leaves the session to the cookie', async () => {
    const fetchMock = stubFetch([
      { method: 'GET', path: '/channel-connections', status: 200, body: [] },
    ]);

    const body = await httpClient('/channel-connections', { method: 'GET' });

    expect(body).toEqual([]);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/channel-connections');
    expect(new Headers(init?.headers).has('x-admin-token')).toBe(false);
  });

  it('throws an ApiError with the status when the API refuses', async () => {
    stubFetch([{ method: 'GET', path: '/channel-connections', status: 401 }]);

    const request = httpClient('/channel-connections', { method: 'GET' });

    await expect(request).rejects.toThrow(ApiError);
    await expect(request).rejects.toMatchObject({ status: 401 });
  });
});
