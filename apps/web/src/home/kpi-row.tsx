import {
  BotIcon,
  MessagesSquareIcon,
  UserRoundIcon,
  WalletIcon,
  type LucideIcon,
} from 'lucide-react';
import { useId, type ReactNode } from 'react';
import type {
  AgentResponseDto,
  ConversationInsightsResponseDto,
  UsageInsightsResponseDto,
} from '@/api/generated/model';
import { cn } from '@/lib/utils';
import {
  CardError,
  CardSkeleton,
  MissingDataBadge,
  type QueryState,
} from './insight-card';
import {
  change,
  dayMonth,
  formatUsd,
  PERIOD_LABELS,
  percent,
} from './insight-labels';
import type { Period, PeriodWindow } from './period-window';

export function KpiRow({
  period,
  span,
  timeZone,
  conversations,
  usages,
  agents,
}: {
  period: Period;
  span: PeriodWindow | undefined;
  timeZone: string | undefined;
  conversations: QueryState<ConversationInsightsResponseDto>;
  usages: QueryState<UsageInsightsResponseDto>;
  agents: QueryState<AgentResponseDto[]>;
}) {
  const labels = PERIOD_LABELS[period];
  const insights = conversations.data;
  const delta =
    insights &&
    change(insights.conversations.current, insights.conversations.previous);
  // Conversations the merchant took over count neither for nor against the agent.
  const forTheAgent =
    insights &&
    insights.conversations.current - insights.conversations.takenOver;

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Kpi
        icon={MessagesSquareIcon}
        label={labels.conversations}
        query={conversations}
        value={insights && String(insights.conversations.current)}
        detail={
          delta === null || delta === undefined ? (
            <Detail>sem base de comparação</Detail>
          ) : (
            <Detail tone={delta >= 0 ? 'good' : 'neutral'}>
              {`${delta > 0 ? '+' : ''}${delta}% ${labels.comparison}`}
            </Detail>
          )
        }
      />
      <Kpi
        icon={BotIcon}
        label="Respondidas pelo agente"
        query={conversations}
        value={insights && percent(insights.resolvedByAgent, forTheAgent ?? 0)}
        detail={
          insights && (
            <Detail tone="good">
              {`${insights.resolvedByAgent} de ${forTheAgent} sem humano`}
            </Detail>
          )
        }
      />
      <Kpi
        icon={UserRoundIcon}
        label="Foram para humano"
        query={conversations}
        value={insights && String(insights.handedOff)}
        detail={
          insights && (
            <Detail
              tone={insights.awaitingHuman.count > 0 ? 'warn' : 'neutral'}
            >
              {`${insights.awaitingHuman.count} aguardando agora`}
            </Detail>
          )
        }
      />
      <SpendKpi
        period={period}
        span={span}
        timeZone={timeZone}
        usages={usages}
        agents={agents}
      />
    </div>
  );
}

function SpendKpi({
  period,
  span,
  timeZone,
  usages,
  agents,
}: {
  period: Period;
  span: PeriodWindow | undefined;
  timeZone: string | undefined;
  usages: QueryState<UsageInsightsResponseDto>;
  agents: QueryState<AgentResponseDto[]>;
}) {
  const spent = usages.data;
  const recordedSince = spent?.recordedSince
    ? new Date(spent.recordedSince)
    : null;
  const limits = (agents.data ?? []).flatMap(
    (agent) => agent.spendingLimitPerDayMicroUsd ?? [],
  );
  const dailyLimit =
    limits.length === 0
      ? 'sem limite diário'
      : `de ${formatUsd(limits.reduce((sum, limit) => sum + limit, 0))} por dia`;

  return (
    <Kpi
      icon={WalletIcon}
      label="Gasto do agente"
      query={usages}
      value={spent && (recordedSince ? formatUsd(spent.costMicroUsd) : '—')}
      detail={
        spent && (
          <div className="flex flex-col gap-1.5">
            <Detail tone="good">
              {!recordedSince
                ? 'ainda sem gasto registrado'
                : period === 'today'
                  ? dailyLimit
                  : PERIOD_LABELS[period].suffix}
            </Detail>
            {recordedSince && span && timeZone && recordedSince > span.from && (
              <MissingDataBadge
                label={`gasto registrado desde ${dayMonth(recordedSince, timeZone)}`}
                explanation="O gasto só passou a ser registrado nessa data; o período inclui dias sem registro."
              />
            )}
          </div>
        )
      }
    />
  );
}

function Kpi({
  icon: Icon,
  label,
  query,
  value,
  detail,
}: {
  icon: LucideIcon;
  label: string;
  query: { isError: boolean };
  value: string | undefined;
  detail: ReactNode;
}) {
  const labelId = useId();
  return (
    <section
      aria-labelledby={labelId}
      className="flex flex-col gap-2.5 rounded-xl border border-zinc-200 p-[18px]"
    >
      <div className="flex items-center gap-1.5 text-zinc-500">
        <Icon className="size-3.5" />
        <h2 id={labelId} className="text-xs font-medium">
          {label}
        </h2>
      </div>
      {query.isError ? (
        <CardError />
      ) : value === undefined ? (
        <>
          <CardSkeleton className="h-[34px] w-24" />
          <CardSkeleton className="h-4 w-32" />
        </>
      ) : (
        <>
          <p className="text-[28px] leading-[34px] font-semibold tracking-[-0.5px] text-zinc-900 tabular-nums">
            {value}
          </p>
          {detail}
        </>
      )}
    </section>
  );
}

function Detail({
  tone = 'neutral',
  children,
}: {
  tone?: 'good' | 'warn' | 'neutral';
  children: ReactNode;
}) {
  return (
    <p
      className={cn(
        'text-xs font-medium',
        tone === 'good' && 'text-green-700',
        tone === 'warn' && 'text-amber-700',
        tone === 'neutral' && 'text-zinc-500',
      )}
    >
      {children}
    </p>
  );
}
