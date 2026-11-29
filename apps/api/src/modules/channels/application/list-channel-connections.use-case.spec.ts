import { describe, expect, it } from 'vitest';
import { ChannelConnection } from '../domain/channel-connection.entity.js';
import type { ChannelConnectionPort } from './channel-connection.port.js';
import { ListChannelConnections } from './list-channel-connections.use-case.js';

describe('ListChannelConnections', () => {
  it('lists the connections without the webhook token hash', async () => {
    const connection = ChannelConnection.register({
      channel: 'whatsapp',
      connector: 'evolution',
      connectorSettings: { instanceName: 'store' },
      credentialId: '0197c4e0-0000-7000-8000-0000000000c1',
    }).connection;
    const connections: ChannelConnectionPort = {
      save: async () => {},
      list: async () => [connection],
      findById: async () => null,
    };

    const output = await new ListChannelConnections(connections).execute();

    expect(output).toHaveLength(1);
    expect(output[0]).toMatchObject({ id: connection.id });
    expect(output[0]).not.toHaveProperty('webhookTokenHash');
  });
});
