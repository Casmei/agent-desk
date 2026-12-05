import { Link } from '@tanstack/react-router';
import { useAuthProfile } from '@/api/generated/auth/auth';
import { cn } from '@/lib/utils';
import { AgentRunsCard } from './agent-runs-card';
import { AwaitingHumanCard } from './awaiting-human-card';
import { HandoffReasonsCard } from './handoff-reasons-card';
import { useHomeInsights } from './home-queries';
import { greeting, hourIn, PERIOD_LABELS } from './insight-labels';
import { KpiRow } from './kpi-row';
import { MessagesChart } from './messages-chart';
import type { Period } from './period-window';
import { SendingGuardsCard } from './sending-guards-card';

const PERIODS: { value: Period; label: string }[] = [
  { value: 'today', label: 'Hoje' },
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
];

export function HomePage({ period }: { period: Period }) {
  const profile = useAuthProfile();
  const home = useHomeInsights(period);
  const firstName = profile.data?.name.split(/\s+/)[0];

  return (
    <main className="flex min-h-0 flex-1 md:pr-3 md:pb-3">
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-background outline-1 -outline-offset-1 outline-border md:rounded-[14px]">
        <div className="flex flex-col gap-6 p-4 md:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="flex flex-1 flex-col gap-1">
              <p className="h-5 text-[13px] font-medium text-zinc-500">
                {firstName &&
                  home.timeZone &&
                  `${greeting(hourIn(home.now, home.timeZone))}, ${firstName}`}
              </p>
              <h1 className="text-[22px] font-semibold tracking-[-0.3px] text-zinc-900">
                {PERIOD_LABELS[period].title}
              </h1>
            </div>
            <nav
              aria-label="Período"
              className="flex w-fit gap-0.5 rounded-lg bg-zinc-100 p-[3px]"
            >
              {PERIODS.map((option) => (
                <Link
                  key={option.value}
                  to="/"
                  search={
                    option.value === 'today' ? {} : { period: option.value }
                  }
                  aria-current={option.value === period ? 'page' : undefined}
                  className={cn(
                    'rounded-md px-3 py-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900',
                    option.value === period &&
                      'bg-white font-semibold text-zinc-900 shadow-[0_1px_2px_rgba(0,0,0,0.1)]',
                  )}
                >
                  {option.label}
                </Link>
              ))}
            </nav>
          </div>

          <KpiRow
            period={period}
            span={home.span}
            timeZone={home.timeZone}
            conversations={home.conversations}
            usages={home.usages}
            agents={home.agents}
          />

          <div className="flex flex-col gap-4 lg:h-[390px] lg:flex-row">
            <MessagesChart
              period={period}
              timeZone={home.timeZone}
              query={home.conversations}
              className="min-w-0 lg:flex-1"
            />
            <AwaitingHumanCard
              query={home.conversations}
              now={home.now}
              className="lg:w-[440px] lg:shrink-0"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <HandoffReasonsCard period={period} query={home.conversations} />
            <AgentRunsCard period={period} query={home.agentRuns} />
            <SendingGuardsCard
              period={period}
              guards={home.sendingGuards}
              usages={home.usages}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
