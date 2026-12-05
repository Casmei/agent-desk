import type { ConversationInsightsResponseDto } from '@/api/generated/model';
import { cn } from '@/lib/utils';
import {
  BarTooltip,
  CardError,
  CardSkeleton,
  InsightCard,
  type QueryState,
} from './insight-card';
import {
  HANDOFF_REASON_LABELS,
  PERIOD_LABELS,
  percent,
} from './insight-labels';
import type { Period } from './period-window';

export function HandoffReasonsCard({
  period,
  query,
}: {
  period: Period;
  query: QueryState<ConversationInsightsResponseDto>;
}) {
  const insights = query.data;
  const handoffs = (insights?.handoffsByReason ?? []).filter(
    (entry) => entry.reason !== 'human_takeover',
  );
  const highest = Math.max(
    1,
    ...handoffs.map((entry) => entry.count),
    insights?.humanTakeovers ?? 0,
  );

  return (
    <InsightCard
      title="Por que foram para humano"
      subtitle={
        insights &&
        `${insights.handedOff} ${insights.handedOff === 1 ? 'handoff' : 'handoffs'} ${PERIOD_LABELS[period].suffix}`
      }
    >
      {query.isError ? (
        <CardError />
      ) : !insights ? (
        <CardSkeleton className="h-40 w-full" />
      ) : (
        <>
          {handoffs.length === 0 && (
            <p className="text-xs text-zinc-400">
              O agente não passou nenhuma conversa para humano no período.
            </p>
          )}
          {handoffs.map((entry) => (
            <ReasonRow
              key={entry.reason}
              label={HANDOFF_REASON_LABELS[entry.reason]}
              count={entry.count}
              highest={highest}
              detail={`${entry.count} de ${insights.handedOff} handoffs (${percent(entry.count, insights.handedOff)})`}
              color={
                entry.reason === 'agent_run_failed'
                  ? 'bg-red-600'
                  : 'bg-amber-500'
              }
            />
          ))}
          {insights.humanTakeovers > 0 && (
            <div className="border-t border-zinc-100 pt-3.5">
              <ReasonRow
                label={HANDOFF_REASON_LABELS.human_takeover}
                count={insights.humanTakeovers}
                highest={highest}
                detail={`${insights.humanTakeovers} ${insights.humanTakeovers === 1 ? 'conversa' : 'conversas'} que você assumiu; não contam contra o agente`}
                color="bg-zinc-400"
              />
            </div>
          )}
        </>
      )}
    </InsightCard>
  );
}

function ReasonRow({
  label,
  count,
  highest,
  detail,
  color,
}: {
  label: string;
  count: number;
  highest: number;
  detail: string;
  color: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex text-xs">
        <span className="flex-1 font-medium text-zinc-700">{label}</span>
        <span className="font-semibold text-zinc-900 tabular-nums">
          {count}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-[3px] bg-zinc-100">
        <BarTooltip
          label={label}
          detail={detail}
          className={cn('h-full rounded-[3px]', color)}
          style={{ width: `${(count / highest) * 100}%` }}
        />
      </div>
    </div>
  );
}
