import type {
  SendingGuardStatusResponseDto,
  UsageInsightsResponseDto,
} from '@/api/generated/model';
import {
  CardError,
  CardSkeleton,
  InsightCard,
  type QueryState,
} from './insight-card';
import { formatCompact, formatUsd } from './insight-labels';
import type { Period } from './period-window';

const PERIOD_NOTE: Record<Period, string> = {
  today: '',
  '7d': ' · 7 dias',
  '30d': ' · 30 dias',
};

export function SendingGuardsCard({
  period,
  guards,
  usages,
}: {
  period: Period;
  guards: QueryState<SendingGuardStatusResponseDto>;
  usages: QueryState<UsageInsightsResponseDto>;
}) {
  const status = guards.data;
  const spent = usages.data;
  const note = PERIOD_NOTE[period];

  return (
    <InsightCard title="Travas de envio" subtitle="Envios automáticos de hoje">
      {guards.isError ? (
        <CardError />
      ) : !status ? (
        <CardSkeleton className="h-[52px] w-full" />
      ) : (
        <>
          <div className="flex items-end gap-1.5">
            <span className="text-[28px] leading-[34px] font-semibold text-zinc-900 tabular-nums">
              {status.sentToday}
            </span>
            <span className="pb-1 text-[13px] font-medium text-zinc-500">
              de {status.dailyLimit} hoje
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-[4px] bg-zinc-100">
            <div
              className="h-full rounded-[4px] bg-blue-600"
              style={{
                width: `${Math.min(100, (status.sentToday / status.dailyLimit) * 100)}%`,
              }}
            />
          </div>
        </>
      )}
      <div className="h-1" />
      <Stat
        label="Pausa dos envios"
        value={
          status && (status.automaticSendingPaused ? 'Ligada' : 'Desligada')
        }
      />
      <Stat
        label={`Tokens do modelo${note}`}
        value={
          spent &&
          (spent.recordedSince
            ? formatCompact(spent.promptTokens + spent.completionTokens)
            : '—')
        }
      />
      <Stat
        label={`Custo médio por conversa${note}`}
        value={
          spent &&
          (spent.conversationsWithUsage === 0
            ? '—'
            : formatUsd(spent.costMicroUsd / spent.conversationsWithUsage))
        }
      />
    </InsightCard>
  );
}

function Stat({ label, value }: { label: string; value: string | undefined }) {
  return (
    <div className="flex border-t border-zinc-100 pt-2 text-xs">
      <span className="flex-1 font-medium text-zinc-500">{label}</span>
      {value === undefined ? (
        <CardSkeleton className="h-4 w-16" />
      ) : (
        <span className="font-semibold text-zinc-900">{value}</span>
      )}
    </div>
  );
}
