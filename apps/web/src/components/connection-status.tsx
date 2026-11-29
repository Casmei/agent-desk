import {
  useChannelConnectionsList,
  useChannelConnectionsStatus,
} from '@/api/generated/channel-connections/channel-connections';
import { cn } from '@/lib/utils';

const LABELS = {
  connected: 'WhatsApp conectado',
  connecting: 'WhatsApp conectando',
  disconnected: 'WhatsApp desconectado',
} as const;

/** The status of the WhatsApp number; the MVP has a single connection. */
export function ConnectionStatus() {
  const connections = useChannelConnectionsList();
  const connectionId = connections.data?.[0]?.id ?? '';
  const status = useChannelConnectionsStatus(connectionId, {
    query: { enabled: connectionId !== '', refetchInterval: 60_000 },
  });
  if (!status.data) return null;

  const { status: value } = status.data;
  return (
    <span
      className={cn(
        'flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium',
        value === 'connected'
          ? 'bg-success-muted text-success-foreground'
          : 'bg-amber-50 text-amber-700',
      )}
    >
      <span
        className={cn(
          'size-[7px] rounded-full',
          value === 'connected' ? 'bg-success' : 'bg-warning',
        )}
      />
      {LABELS[value]}
    </span>
  );
}
