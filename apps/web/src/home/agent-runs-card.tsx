import type { ReactNode } from 'react';
import type { AgentRunInsightsResponseDto } from '@/api/generated/model';
import { cn } from '@/lib/utils';
import {
  BarTooltip,
  CardError,
  CardSkeleton,
  InsightCard,
  MissingDataBadge,
  type QueryState,
} from './insight-card';
import {
  DISCARD_REASON_LABELS,
  PERIOD_LABELS,
  percent,
} from './insight-labels';
import type { Period } from './period-window';

export function AgentRunsCard({
  period,
  query,
}: {
  period: Period;
  query: QueryState<AgentRunInsightsResponseDto>;
}) {
  const runs = query.data;
  const segments = runs
    ? [
        {
          label: 'Respostas enviadas',
          count: runs.completed,
          color: 'bg-blue-600',
        },
        { label: 'Descartadas', count: runs.discarded, color: 'bg-zinc-400' },
        { label: 'Falharam', count: runs.failed, color: 'bg-red-600' },
      ].filter((segment) => segment.count > 0)
    : [];

  return (
    <InsightCard
      title="Execuções do agente"
      subtitle={
        runs &&
        `${runs.total} ${runs.total === 1 ? 'execução' : 'execuções'} ${PERIOD_LABELS[period].suffix}`
      }
    >
      {query.isError ? (
        <CardError />
      ) : !runs ? (
        <CardSkeleton className="h-40 w-full" />
      ) : (
        <>
          <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-[5px] bg-zinc-100">
            {segments.map((segment) => (
              <BarTooltip
                key={segment.label}
                label={segment.label}
                detail={`${segment.label}: ${segment.count} (${percent(segment.count, runs.total)})`}
                className={segment.color}
                style={{ flexGrow: segment.count }}
              />
            ))}
          </div>
          <RunRow
            color="bg-blue-600"
            label="Respostas enviadas"
            detail={percent(runs.completed, runs.total)}
            value={runs.completed}
          />
          <RunRow
            color="bg-zinc-400"
            label="Descartadas"
            detail={
              runs.discardsByReason
                .slice(0, 2)
                .map((entry) => DISCARD_REASON_LABELS[entry.reason])
                .join(', ') || '—'
            }
            value={runs.discarded}
          />
          <RunRow
            color="bg-red-600"
            label="Falharam"
            // TODO: show the failure reason once agent runs record it.
            detail={
              <MissingDataBadge
                label="motivo não registrado"
                explanation="A execução não guarda o motivo da falha ainda."
              />
            }
            value={runs.failed}
          />
        </>
      )}
    </InsightCard>
  );
}

function RunRow({
  color,
  label,
  detail,
  value,
}: {
  color: string;
  label: string;
  detail: ReactNode;
  value: number;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span className={cn('size-2 shrink-0 rounded-[2px]', color)} />
      <div className="flex min-w-0 flex-1 flex-col gap-px">
        <span className="text-[13px] font-medium text-zinc-900">{label}</span>
        {typeof detail === 'string' ? (
          <span className="truncate text-[11px] text-zinc-500">{detail}</span>
        ) : (
          detail
        )}
      </div>
      <span className="text-[15px] font-semibold text-zinc-900 tabular-nums">
        {value}
      </span>
    </div>
  );
}
