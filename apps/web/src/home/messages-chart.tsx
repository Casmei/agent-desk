import { Bar, BarChart, CartesianGrid, XAxis } from 'recharts';
import type { ConversationInsightsResponseDto } from '@/api/generated/model';
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { cn } from '@/lib/utils';
import { chartRows } from './chart-rows';
import {
  CardError,
  CardSkeleton,
  InsightCard,
  type QueryState,
} from './insight-card';
import { PERIOD_LABELS } from './insight-labels';
import type { Period } from './period-window';

const chartConfig = {
  contact: { label: 'Contato', color: '#D4D4D8' },
  agent: { label: 'Agente', color: '#2563EB' },
  human: { label: 'Humano', color: '#F59E0B' },
} satisfies ChartConfig;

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
  const rows =
    intervals && timeZone ? chartRows(intervals, period, timeZone) : undefined;
  const empty = rows?.every((row) => row.contact + row.agent + row.human === 0);

  return (
    <InsightCard
      title={PERIOD_LABELS[period].chart}
      subtitle="Recebidas dos contatos e enviadas pelo agente e por humanos"
      className={cn('gap-4', className)}
    >
      {query.isError ? (
        <CardError />
      ) : !rows ? (
        <CardSkeleton className="h-[226px] w-full" />
      ) : (
        <div className="relative min-h-0 flex-1">
          {empty && (
            <p className="absolute inset-x-0 top-1/3 z-10 text-center text-xs text-zinc-400">
              Nenhuma mensagem no período.
            </p>
          )}
          <ChartContainer
            config={chartConfig}
            className="aspect-auto h-full min-h-[226px] w-full"
          >
            <BarChart accessibilityLayer data={rows} barGap={3}>
              <CartesianGrid vertical={false} stroke="#F4F4F5" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={8}
                tick={{ fill: '#A1A1AA', fontSize: 11, fontWeight: 500 }}
              />
              <ChartTooltip
                cursor={{ fill: '#F4F4F5' }}
                content={<ChartTooltipContent />}
              />
              <ChartLegend
                verticalAlign="top"
                align="right"
                itemSorter={null}
                content={
                  <ChartLegendContent className="justify-end pt-0 pb-3" />
                }
              />
              {(['contact', 'agent', 'human'] as const).map((key) => (
                <Bar
                  key={key}
                  dataKey={key}
                  fill={`var(--color-${key})`}
                  radius={[2, 2, 0, 0]}
                  barSize={8}
                />
              ))}
            </BarChart>
          </ChartContainer>
        </div>
      )}
    </InsightCard>
  );
}
