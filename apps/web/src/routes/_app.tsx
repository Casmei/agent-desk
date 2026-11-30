import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { authProfile, getAuthProfileQueryKey } from '@/api/generated/auth/auth';
import { ApiError } from '@/api/http-client';
import { AppHeader } from '@/components/app-header';

export const Route = createFileRoute('/_app')({
  beforeLoad: async ({ context: { queryClient } }) => {
    try {
      await queryClient.ensureQueryData({
        queryKey: getAuthProfileQueryKey(),
        queryFn: () => authProfile(),
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        throw redirect({ to: '/login' });
      }
      throw error;
    }
  },
  component: () => (
    <div className="flex h-svh flex-col bg-canvas">
      <AppHeader />
      <Outlet />
    </div>
  ),
});
