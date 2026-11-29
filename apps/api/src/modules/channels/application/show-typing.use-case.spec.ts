import { describe, expect, it } from 'vitest';
import { ChannelConnection } from '../domain/channel-connection.entity.js';
import type { ChannelConnectionPort } from './channel-connection.port.js';
import type { ChannelConnector } from './channel-connector.port.js';
import { ShowTypingInChannel } from './show-typing.use-case.js';

const connection = ChannelConnection.register({
  channel: 'whatsapp',
  connector: 'evolution',
  connectorSettings: {
    baseUrl: 'http://localhost:8080',
    instanceName: 'store',
  },
  connectorSecrets: { apiKey: 'evo-api-key-123' },
}).connection;

const typing = {
  channelConnectionId: connection.id,
  contactAddress: '100000000000001@lid',
  durationMs: 1500,
};

function connectorWith(showTyping?: ChannelConnector['showTyping']) {
  const connector: ChannelConnector = {
    normalizeInbound: () => ({ kind: 'group' }),
    statusOf: async () => 'connected',
    sendText: async () => ({ externalId: 'unused' }),
    ...(showTyping && { showTyping }),
  };
  return connector;
}

const connections: ChannelConnectionPort = {
  save: async () => {},
  list: async () => [connection],
  findById: async () => connection,
};

describe('ShowTypingInChannel', () => {
  it('shows typing to the contact when the connector can', async () => {
    const shown: { address: string; durationMs: number }[] = [];
    const connector = connectorWith(async (_connection, presence) => {
      shown.push(presence);
    });

    await new ShowTypingInChannel(connections, connector).execute(typing);

    expect(shown).toEqual([
      { address: '100000000000001@lid', durationMs: 1500 },
    ]);
  });

  it('does nothing when the connector cannot show typing', async () => {
    await expect(
      new ShowTypingInChannel(connections, connectorWith()).execute(typing),
    ).resolves.toBeUndefined();
  });
});
