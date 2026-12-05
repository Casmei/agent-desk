import { createFileRoute } from '@tanstack/react-router';
import { HomePage } from '@/home/home-page';

type HomeSearch = { period?: '7d' | '30d' };

export const Route = createFileRoute('/_app/')({
  validateSearch: (search: Record<string, unknown>): HomeSearch => ({
    ...((search.period === '7d' || search.period === '30d') && {
      period: search.period,
    }),
  }),
  component: function Home() {
    const { period } = Route.useSearch();
    return <HomePage period={period ?? 'today'} />;
  },
});
