import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ChannelProviderUnavailableError } from '../../domain/channel-provider-unavailable.error.js';
import { ChannelConnection } from '../../domain/channel-connection.entity.js';
import { EvolutionConnector } from './evolution.connector.js';
import {
  type FakeEvolutionServer,
  startFakeEvolution,
} from './fake-evolution-server.js';

function connectionTo(baseUrl: string): ChannelConnection {
  return ChannelConnection.register({
    channel: 'whatsapp',
    connector: 'evolution',
    connectorSettings: { baseUrl, instanceName: 'store' },
    connectorSecrets: { apiKey: 'evo-api-key-123' },
  }).connection;
}

describe('EvolutionConnector against an Evolution server', () => {
  const connector = new EvolutionConnector();
  let evolution: FakeEvolutionServer;

  beforeAll(async () => {
    evolution = await startFakeEvolution();
  });

  afterAll(async () => {
    await evolution.close();
  });

  it('reads the connection state of the instance', async () => {
    evolution.respond('/instance/connectionState/store', 200, {
      instance: { instanceName: 'store', state: 'open' },
    });

    const status = await connector.statusOf(connectionTo(evolution.baseUrl));

    expect(status).toBe('connected');
    expect(evolution.requests.at(-1)?.headers.apikey).toBe('evo-api-key-123');
  });

  it('reports a closed instance as disconnected', async () => {
    evolution.respond('/instance/connectionState/store', 200, {
      instance: { instanceName: 'store', state: 'close' },
    });

    expect(await connector.statusOf(connectionTo(evolution.baseUrl))).toBe(
      'disconnected',
    );
  });

  it('fails with a clear error when the Evolution is unreachable', async () => {
    await expect(
      connector.statusOf(connectionTo('http://127.0.0.1:1')),
    ).rejects.toBeInstanceOf(ChannelProviderUnavailableError);
  });
});
