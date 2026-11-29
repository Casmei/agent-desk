import type { QueryClient } from '@tanstack/react-query';
import { createRouter, type RouterHistory } from '@tanstack/react-router';
import { ApiError } from '@/api/http-client';
import { adminToken } from '@/auth/admin-token';
import { routeTree } from './routeTree.gen';

export function createAppRouter(
  queryClient: QueryClient,
  history?: RouterHistory,
) {
  const router = createRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: 'intent',
    scrollRestoration: true,
    ...(history && { history }),
  });

  // A token changed on the server makes every call fail with 401: drop the
  // stored one and ask for it again.
  queryClient.getQueryCache().subscribe(({ query }) => {
    const { error } = query.state;
    if (
      error instanceof ApiError &&
      error.status === 401 &&
      adminToken.read()
    ) {
      adminToken.clear();
      void router.navigate({ to: '/login' });
    }
  });

  return router;
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
