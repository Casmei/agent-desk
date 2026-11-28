import { describe, expect, it } from 'vitest';
import type { RecordInboundMessage } from '../../conversations/application/record-inbound-message.use-case.js';
import type { ChannelConnector } from './channel-connector.port.js';
import { ReceiveChannelInbound } from './receive-channel-inbound.use-case.js';

describe('ReceiveChannelInbound', () => {
  it('normalizes the payload with the channel connector', async () => {
    let received: unknown;
    const connector: ChannelConnector = {
      normalizeInbound: (payload) => {
        received = payload;
        return { kind: 'group' };
      },
      statusOf: async () => 'connected',
      sendText: async () => ({ externalId: 'unused' }),
    };
    const payload = { event: 'messages.upsert' };

    const recordInboundMessage = {
      execute: async () => {},
    } as unknown as RecordInboundMessage;

    await new ReceiveChannelInbound(connector, recordInboundMessage).execute({
      connectionId: 'connection-id',
      payload,
    });

    expect(received).toBe(payload);
  });
});
