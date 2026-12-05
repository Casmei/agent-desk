import { Link } from '@tanstack/react-router';
import { ArrowRightIcon } from 'lucide-react';
import type { ConversationInsightsResponseDto } from '@/api/generated/model';
import { contactName, initials } from '@/inbox/labels';
import { cn } from '@/lib/utils';
import {
  CardError,
  CardSkeleton,
  InsightCard,
  type QueryState,
} from './insight-card';
import { HANDOFF_REASON_LABELS, waitingSince } from './insight-labels';

export function AwaitingHumanCard({
  query,
  now,
  className,
}: {
  query: QueryState<ConversationInsightsResponseDto>;
  now: Date;
  className?: string;
}) {
  const awaiting = query.data?.awaitingHuman;

  return (
    <InsightCard
      title="Precisam de você"
      subtitle="Conversas com humano, mais antigas primeiro"
      className={cn('gap-1', className)}
      aside={
        awaiting && (
          <span className="rounded-full bg-amber-100 px-[9px] py-[3px] text-xs font-semibold text-amber-700">
            {awaiting.count}
          </span>
        )
      }
    >
      <div className="h-2" />
      {query.isError ? (
        <CardError />
      ) : !awaiting ? (
        <CardSkeleton className="h-48 w-full" />
      ) : awaiting.count === 0 ? (
        <p className="py-6 text-center text-xs text-zinc-400">
          Nenhuma conversa esperando um humano agora.
        </p>
      ) : (
        <ul className="flex flex-col">
          {awaiting.oldest.map((item) => {
            const name = contactName(item.contact);
            return (
              <li key={item.conversationId}>
                <Link
                  to="/conversations/$conversationId"
                  params={{ conversationId: item.conversationId }}
                  className="-mx-2 flex items-center gap-3 rounded-lg border-b border-zinc-100 px-2 py-[9px] hover:bg-zinc-50"
                >
                  <span className="flex size-[30px] shrink-0 items-center justify-center rounded-full bg-zinc-100 text-[11px] font-semibold text-zinc-600">
                    {initials(name)}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-[13px] font-semibold text-zinc-900">
                      {name}
                    </span>
                    <span
                      className={cn(
                        'truncate text-xs',
                        item.reason === 'agent_run_failed'
                          ? 'text-red-600'
                          : 'text-zinc-500',
                      )}
                    >
                      {item.reason in HANDOFF_REASON_LABELS
                        ? HANDOFF_REASON_LABELS[
                            item.reason as keyof typeof HANDOFF_REASON_LABELS
                          ]
                        : 'Com humano desde o início'}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-medium text-zinc-400">
                    {waitingSince(new Date(item.since), now)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex-1" />
      <Link
        to="/conversations"
        search={{ owner: 'human' }}
        className="flex w-fit items-center gap-1 pt-2 text-xs font-semibold text-blue-600 hover:underline"
      >
        Abrir conversas com humano
        <ArrowRightIcon className="size-[13px]" />
      </Link>
    </InsightCard>
  );
}
