import { describe, expect, it } from 'vitest';
import { adminToken } from '@/auth/admin-token';
import { stubFetch } from '@/test/stub-fetch';
import { ApiError, httpClient } from './http-client';

describe('httpClient', () => {
  it('calls the API under /api with the stored admin token', async () => {
    adminToken.save('stored-token', { remember: true });
    const fetchMock = stubFetch([
      { method: 'GET', path: '/channel-connections', status: 200, body: [] },
    ]);

    const body = await httpClient('/channel-connections', { method: 'GET' });

    expect(body).toEqual([]);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/channel-connections');
    expect(new Headers(init?.headers).get('x-admin-token')).toBe(
      'stored-token',
    );
  });

  it('keeps an admin token passed by the caller', async () => {
    adminToken.save('stored-token', { remember: true });
    const fetchMock = stubFetch([
      { method: 'GET', path: '/channel-connections', status: 200, body: [] },
    ]);

    await httpClient('/channel-connections', {
      method: 'GET',
      headers: { 'x-admin-token': 'typed-token' },
    });

    const [, init] = fetchMock.mock.calls[0]!;
    expect(new Headers(init?.headers).get('x-admin-token')).toBe('typed-token');
  });

  it('throws an ApiError with the status when the API refuses', async () => {
    stubFetch([{ method: 'GET', path: '/channel-connections', status: 401 }]);

    const request = httpClient('/channel-connections', { method: 'GET' });

    await expect(request).rejects.toThrow(ApiError);
    await expect(request).rejects.toMatchObject({ status: 401 });
  });
});
