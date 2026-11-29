import { createFileRoute, Outlet } from '@tanstack/react-router';
import { SettingsNav } from '@/settings/settings-nav';

export const Route = createFileRoute('/_app/settings')({
  component: () => (
    <div className="flex min-h-0 flex-1 md:pr-3 md:pb-3">
      <aside className="hidden w-[248px] shrink-0 overflow-y-auto px-4 pt-2 pb-4 md:block">
        <SettingsNav />
      </aside>
      <main className="min-w-0 flex-1 overflow-y-auto bg-background md:rounded-[14px] md:border">
        <Outlet />
      </main>
    </div>
  ),
});
