import type { ConversationInsightsResponseDto } from '@/api/generated/model';
import { cn } from '@/lib/utils';
import {
  CardError,
  CardSkeleton,
  InsightCard,
  type QueryState,
} from './insight-card';
import { dayMonth, hourIn, PERIOD_LABELS } from './insight-labels';
import type { Period } from './period-window';

const SERIES = [
  { key: 'contact', label: 'Contato', color: 'bg-zinc-300' },
  { key: 'agent', label: 'Agente', color: 'bg-blue-600' },
  { key: 'human', label: 'Humano', color: 'bg-amber-500' },
] as const;

const PLOT_HEIGHT = 200;

export function MessagesChart({
  period,
  timeZone,
  query,
  className,
}: {
  period: Period;
  timeZone: string | undefined;
  query: QueryState<ConversationInsightsResponseDto>;
  className?: string;
}) {
  const intervals = query.data?.messagesByInterval;
  const highest = Math.max(
    1,
    ...(intervals ?? []).flatMap((entry) => [
      entry.contact,
      entry.agent,
      entry.human,
    ]),
  );
  const empty = intervals?.every(
    (entry) => entry.contact + entry.agent + entry.human === 0,
  );
  // With many columns, every other label keeps them from overlapping.
  const labelEvery = (intervals?.length ?? 0) > 16 ? 2 : 1;

  return (
    <InsightCard
      title={PERIOD_LABELS[period].chart}
      subtitle="Recebidas dos contatos e enviadas pelo agente e por humanos"
      className={cn('gap-4', className)}
      aside={
        <div className="hidden items-center gap-3.5 sm:flex">
          {SERIES.map((series) => (
            <span
              key={series.key}
              className="flex items-center gap-1.5 text-xs font-medium text-zinc-600"
            >
              <span className={cn('size-2 rounded-[2px]', series.color)} />
              {series.label}
            </span>
          ))}
        </div>
      }
    >
      {query.isError ? (
        <CardError />
      ) : !intervals || !timeZone ? (
        <CardSkeleton className="h-[226px] w-full" />
      ) : (
        <div className="relative flex min-h-0 flex-1 items-end gap-1 sm:gap-2.5">
          {empty && (
            <p className="absolute inset-x-0 top-1/3 text-center text-xs text-zinc-400">
              Nenhuma mensagem no período.
            </p>
          )}
          {intervals.map((entry, index) => {
            const startsAt = new Date(entry.startsAt);
            const label =
              period === 'today'
                ? `${hourIn(startsAt, timeZone)}h`
                : dayMonth(startsAt, timeZone);
            return (
              <div
                key={entry.startsAt}
                className="flex min-w-0 flex-1 flex-col items-center gap-2"
              >
                <div
                  className="flex items-end gap-px sm:gap-[3px]"
                  style={{ height: PLOT_HEIGHT }}
                  role="img"
                  aria-label={`${label}: ${entry.contact} do contato, ${entry.agent} do agente, ${entry.human} de humanos`}
                >
                  {SERIES.map((series) => {
                    const value = entry[series.key];
                    return (
                      <div
                        key={series.key}
                        className={cn(
                          'w-1 rounded-t-[2px] sm:w-1.5 lg:w-2',
                          series.color,
                        )}
                        style={{
                          height:
                            value === 0
                              ? 0
                              : Math.max(2, (value / highest) * PLOT_HEIGHT),
                        }}
                      />
                    );
                  })}
                </div>
                <span
                  className={cn(
                    'text-[11px] font-medium whitespace-nowrap text-zinc-400 tabular-nums',
                    index % labelEvery !== 0 && 'invisible',
                  )}
                >
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </InsightCard>
  );
}
