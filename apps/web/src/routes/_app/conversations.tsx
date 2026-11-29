import { createFileRoute } from '@tanstack/react-router';
import { InboxLayout } from '@/inbox/inbox-layout';

type InboxSearch = { q?: string; owner?: 'human' };

export const Route = createFileRoute('/_app/conversations')({
  validateSearch: (search: Record<string, unknown>): InboxSearch => ({
    ...(typeof search.q === 'string' && search.q && { q: search.q }),
    ...(search.owner === 'human' && { owner: 'human' }),
  }),
  component: InboxLayout,
});
