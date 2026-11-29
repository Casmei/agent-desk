import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { channelConnectionsList } from '@/api/generated/channel-connections/channel-connections';
import { adminToken } from '@/auth/admin-token';
import { stubFetch } from '@/test/stub-fetch';
import { createAppRouter } from './router';

function renderAt(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const router = createAppRouter(
    queryClient,
    createMemoryHistory({ initialEntries: [path] }),
  );
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, queryClient };
}

it('sends the owner to the login when there is no admin token', async () => {
  const { router } = renderAt('/');

  expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeTruthy();
  expect(router.state.location.pathname).toBe('/login');
});

it('opens the panel at the root once signed in', async () => {
  adminToken.save('valid-token', { remember: true });

  const { router } = renderAt('/');

  expect(await screen.findByRole('button', { name: 'Sair' })).toBeTruthy();
  expect(router.state.location.pathname).toBe('/');
});

it('drops the token and goes back to the login when the API refuses it', async () => {
  adminToken.save('revoked-token', { remember: true });
  stubFetch([{ method: 'GET', path: '/channel-connections', status: 401 }]);
  const { router, queryClient } = renderAt('/');
  await screen.findByRole('button', { name: 'Sair' });

  await queryClient
    .fetchQuery({
      queryKey: ['channel-connections'],
      queryFn: () => channelConnectionsList(),
    })
    .catch(() => undefined);

  expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeTruthy();
  expect(router.state.location.pathname).toBe('/login');
  expect(adminToken.read()).toBeNull();
});
