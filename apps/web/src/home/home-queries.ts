import { keepPreviousData } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useAgentRunsInsights } from '@/api/generated/agent-runs/agent-runs';
import { useAgentsList } from '@/api/generated/agents/agents';
import { useChannelConnectionsList } from '@/api/generated/channel-connections/channel-connections';
import { useConversationsInsights } from '@/api/generated/conversations/conversations';
import { useSendingGuardSettingsGet } from '@/api/generated/sending-guards/sending-guards';
import { useUsagesInsights } from '@/api/generated/usages/usages';
import { useNow } from '@/inbox/use-now';
import { type Period, periodWindow } from './period-window';

/**
 * Everything the home screen reads. The sending guards come first because their time zone
 * defines the business's day; the three insights then load side by side, each on its own.
 */
export function useHomeInsights(period: Period) {
  const now = useNow();
  const connections = useChannelConnectionsList();
  const connectionId = connections.data?.[0]?.id ?? '';
  const sendingGuards = useSendingGuardSettingsGet(connectionId, {
    query: { enabled: connectionId !== '' },
  });
  // Without a connection, or when its sending guards fail to load, the browser's zone is the best guess.
  const sendingGuardsUnavailable =
    connections.isError ||
    connections.data?.length === 0 ||
    sendingGuards.isError;
  const timeZone =
    sendingGuards.data?.timeZone ??
    (sendingGuardsUnavailable
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : undefined);

  const span = useMemo(
    () => (timeZone ? periodWindow(period, timeZone, now) : undefined),
    [period, timeZone, now],
  );
  const range = span && {
    from: span.from.toISOString(),
    to: span.to.toISOString(),
  };
  const options = {
    query: { enabled: range !== undefined, placeholderData: keepPreviousData },
  };

  const conversations = useConversationsInsights(
    {
      from: range?.from ?? '',
      to: range?.to ?? '',
      previousFrom: span?.previousFrom.toISOString() ?? '',
      previousTo: span?.previousTo.toISOString() ?? '',
      timeZone: timeZone ?? '',
      interval: span?.interval ?? 'hour',
    },
    options,
  );
  const agentRuns = useAgentRunsInsights(
    { from: range?.from ?? '', to: range?.to ?? '' },
    options,
  );
  const usages = useUsagesInsights(
    { from: range?.from ?? '', to: range?.to ?? '' },
    options,
  );
  const agents = useAgentsList();

  return {
    now,
    timeZone,
    span,
    sendingGuards,
    conversations,
    agentRuns,
    usages,
    agents,
  };
}
