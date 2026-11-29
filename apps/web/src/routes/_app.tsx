import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { adminToken } from '@/auth/admin-token';
import { AppHeader } from '@/components/app-header';

export const Route = createFileRoute('/_app')({
  beforeLoad: () => {
    if (!adminToken.read()) throw redirect({ to: '/login' });
  },
  component: () => (
    <div className="flex h-svh flex-col bg-canvas">
      <AppHeader />
      <Outlet />
    </div>
  ),
});
