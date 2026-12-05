import { fireEvent, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { channelConnectionsList } from '@/api/generated/channel-connections/channel-connections';
import { renderAt } from '@/test/render-app';
import { stubFetch } from '@/test/stub-fetch';

const profile = {
  id: 'user-1',
  businessId: 'business-1',
  name: 'Ana',
  email: 'ana@loja.com',
};

function stubLoggedIn(extra: Parameters<typeof stubFetch>[0] = []) {
  return stubFetch([
    ...extra,
    { method: 'GET', path: '/auth/profile', status: 200, body: profile },
    { method: 'GET', path: '/channel-connections', status: 200, body: [] },
    {
      method: 'GET',
      path: '/conversations',
      status: 200,
      body: { items: [], nextCursor: null },
    },
    { method: 'GET', path: '/agents', status: 200, body: [] },
    ...[
      '/conversations/insights',
      '/agent-runs/insights',
      '/usages/insights',
    ].map((path) => ({
      method: 'GET',
      path,
      anyQuery: true,
      status: 500,
    })),
  ]);
}

it('sends the user to the login when there is no session', async () => {
  stubFetch([{ method: 'GET', path: '/auth/profile', status: 401 }]);

  const { router } = renderAt('/');

  expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeTruthy();
  expect(router.state.location.pathname).toBe('/login');
});

it('opens the home screen at the root once logged in', async () => {
  stubLoggedIn();

  const { router } = renderAt('/');

  expect(
    await screen.findByRole('heading', {
      name: 'Como está o atendimento hoje',
    }),
  ).toBeTruthy();
  expect(router.state.location.pathname).toBe('/');
});

it('goes back to the login when the API refuses the session', async () => {
  stubLoggedIn();
  const { router, queryClient } = renderAt('/');
  await screen.findByRole('button', { name: 'Sair' });
  stubFetch([
    { method: 'GET', path: '/channel-connections', status: 401 },
    { method: 'GET', path: '/auth/profile', status: 401 },
  ]);

  await queryClient
    .fetchQuery({
      queryKey: ['channel-connections-refused'],
      queryFn: () => channelConnectionsList(),
    })
    .catch(() => undefined);

  expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeTruthy();
  expect(router.state.location.pathname).toBe('/login');
});

it('logs out and goes back to the login', async () => {
  const fetchMock = stubLoggedIn([
    { method: 'POST', path: '/auth/logout', status: 204 },
  ]);
  const { router } = renderAt('/');

  fireEvent.click(await screen.findByRole('button', { name: 'Sair' }));

  expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeTruthy();
  expect(router.state.location.pathname).toBe('/login');
  expect(
    fetchMock.mock.calls.some(
      ([url, init]) =>
        String(url).endsWith('/auth/logout') && init?.method === 'POST',
    ),
  ).toBe(true);
});
