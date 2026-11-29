import { describe, expect, it } from 'vitest';
import { GetMessageDelivery } from '../../conversations/application/get-message-delivery.use-case.js';
import type {
  DeliveryOutcome,
  MessageDelivery,
  MessagePort,
} from '../../conversations/application/message.port.js';
import { RecordMessageDelivery } from '../../conversations/application/record-message-delivery.use-case.js';
import { ChannelConnection } from '../domain/channel-connection.entity.js';
import { ChannelProviderUnavailableError } from '../domain/channel-provider-unavailable.error.js';
import type { ChannelConnectionPort } from './channel-connection.port.js';
import type { ChannelConnector } from './channel-connector.port.js';
import { DeliverMessage } from './deliver-message.use-case.js';

const connection = ChannelConnection.register({
  channel: 'whatsapp',
  connector: 'evolution',
  connectorSettings: { baseUrl: 'http://evolution', instanceName: 'store' },
  connectorSecrets: { apiKey: 'evo-api-key-123' },
}).connection;

const pending: MessageDelivery = {
  messageId: 'message-id',
  channelConnectionId: connection.id,
  contactAddress: '100000000000001@lid',
  text: 'Temos sim!',
  status: 'pending',
};

function deliverWith({
  delivery,
  sendText,
}: {
  delivery: MessageDelivery;
  sendText: ChannelConnector['sendText'];
}) {
  const sent: { address: string; text: string }[] = [];
  const recorded: DeliveryOutcome[] = [];
  const messages: MessagePort = {
    addIfAbsent: async () => true,
    contactMessagesOf: async () => [],
    historyOf: async () => [],
    countAgentMessagesSince: async () => 0,
    findDelivery: async () => delivery,
    recordDelivery: async (_messageId, outcome) => {
      recorded.push(outcome);
    },
  };
  const connections: ChannelConnectionPort = {
    save: async () => {},
    list: async () => [],
    findById: async () => connection,
  };
  const connector: ChannelConnector = {
    normalizeInbound: () => ({ kind: 'call' }),
    statusOf: async () => 'connected',
    sendText: async (target, message) => {
      sent.push(message);
      return sendText(target, message);
    },
  };
  const deliver = new DeliverMessage(
    new GetMessageDelivery(messages),
    new RecordMessageDelivery(messages),
    connections,
    connector,
  );
  return { deliver, sent, recorded };
}

describe('DeliverMessage', () => {
  it('sends a pending message and records it as sent with the external id', async () => {
    const { deliver, sent, recorded } = deliverWith({
      delivery: pending,
      sendText: async () => ({ externalId: '3EB0ABC' }),
    });

    await deliver.execute({ messageId: pending.messageId });

    expect(sent).toEqual([
      { address: '100000000000001@lid', text: 'Temos sim!' },
    ]);
    expect(recorded).toEqual([{ status: 'sent', externalId: '3EB0ABC' }]);
  });

  it('does not send a message that is no longer pending', async () => {
    const { deliver, sent, recorded } = deliverWith({
      delivery: { ...pending, status: 'sent' },
      sendText: async () => ({ externalId: '3EB0ABC' }),
    });

    await deliver.execute({ messageId: pending.messageId });

    expect(sent).toHaveLength(0);
    expect(recorded).toHaveLength(0);
  });

  it('lets a provider failure through so the queue tries again', async () => {
    const { deliver, recorded } = deliverWith({
      delivery: pending,
      sendText: async () => {
        throw new ChannelProviderUnavailableError(connection.id, 'down');
      },
    });

    await expect(
      deliver.execute({ messageId: pending.messageId }),
    ).rejects.toBeInstanceOf(ChannelProviderUnavailableError);
    expect(recorded).toHaveLength(0);
  });
});
