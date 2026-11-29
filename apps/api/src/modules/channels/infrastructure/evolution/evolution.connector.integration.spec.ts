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

  it('sends a text and returns the id the provider gave to the message', async () => {
    evolution.respond('/message/sendText/store', 201, {
      key: { remoteJid: '100000000000001@lid', fromMe: true, id: '3EB0ABC' },
    });

    const sent = await connector.sendText(connectionTo(evolution.baseUrl), {
      address: '100000000000001@lid',
      text: 'Temos sim!',
    });

    expect(sent).toEqual({ externalId: '3EB0ABC' });
    expect(evolution.requests.at(-1)).toMatchObject({
      method: 'POST',
      headers: { apikey: 'evo-api-key-123' },
      body: { number: '100000000000001@lid', text: 'Temos sim!' },
    });
  });

  it('fails with a clear error when the provider rejects the message', async () => {
    evolution.respond('/message/sendText/store', 500, { error: 'boom' });

    await expect(
      connector.sendText(connectionTo(evolution.baseUrl), {
        address: '100000000000001@lid',
        text: 'Temos sim!',
      }),
    ).rejects.toBeInstanceOf(ChannelProviderUnavailableError);
  });

  it('shows typing to the contact for the given time', async () => {
    evolution.respond('/chat/sendPresence/store', 201, {});

    await connector.showTyping(connectionTo(evolution.baseUrl), {
      address: '100000000000001@lid',
      durationMs: 1500,
    });

    expect(evolution.requests.at(-1)).toMatchObject({
      method: 'POST',
      path: '/chat/sendPresence/store',
      body: {
        number: '100000000000001@lid',
        presence: 'composing',
        delay: 1500,
      },
    });
  });

  it('waits for Evolution while it shows typing for longer than a regular request', async () => {
    evolution.respond('/chat/sendPresence/store', 201, {}, 5500);

    await expect(
      connector.showTyping(connectionTo(evolution.baseUrl), {
        address: '100000000000001@lid',
        durationMs: 6000,
      }),
    ).resolves.toBeUndefined();
  }, 10_000);
});
