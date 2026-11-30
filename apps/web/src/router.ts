import type { QueryClient } from '@tanstack/react-query';
import { createRouter, type RouterHistory } from '@tanstack/react-router';
import { ApiError } from '@/api/http-client';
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

  // An expired session makes every call fail with 401: forget what was
  // loaded for the user and ask for the login again.
  queryClient.getQueryCache().subscribe(({ query }) => {
    const { error } = query.state;
    if (
      error instanceof ApiError &&
      error.status === 401 &&
      router.state.location.pathname !== '/login'
    ) {
      queryClient.clear();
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
