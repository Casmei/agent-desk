import {
  useChannelConnectionsList,
  useChannelConnectionsStatus,
} from '@/api/generated/channel-connections/channel-connections';

export function useWhatsappConnection() {
  const connections = useChannelConnectionsList();
  const connection = connections.data?.find(
    (candidate) => candidate.channel === 'whatsapp',
  );
  const status = useChannelConnectionsStatus(connection?.id ?? '', {
    query: { enabled: Boolean(connection) },
  });

  return { connections, connection, status };
}
