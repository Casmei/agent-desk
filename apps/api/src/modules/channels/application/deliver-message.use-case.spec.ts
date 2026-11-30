import { describe, expect, it } from 'vitest';
import { GetMessageDelivery } from '../../conversations/application/get-message-delivery.use-case.js';
import type {
  DeliveryOutcome,
  MessageDelivery,
  MessagePort,
} from '../../conversations/application/message.port.js';
import { RecordMessageDelivery } from '../../conversations/application/record-message-delivery.use-case.js';
import type { CredentialPort } from '../../credentials/application/credential.port.js';
import { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import { Credential } from '../../credentials/domain/credential.entity.js';
import { ChannelConnection } from '../domain/channel-connection.entity.js';
import { ChannelProviderUnavailableError } from '../domain/channel-provider-unavailable.error.js';
import type { ChannelConnectionPort } from './channel-connection.port.js';
import type { ChannelConnector } from './channel-connector.port.js';
import { DeliverMessage } from './deliver-message.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const credential = Credential.register({
  businessId,
  type: 'evolution',
  name: 'Evolution da loja',
  settings: { baseUrl: 'http://evolution:8080' },
  secrets: { apiKey: 'evo-api-key-123' },
});

const connection = ChannelConnection.register({
  businessId,
  channel: 'whatsapp',
  connector: 'evolution',
  connectorSettings: { instanceName: 'store' },
  credentialId: credential.id,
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
  const sent: { apiKey: string | undefined; text: string }[] = [];
  const recorded: DeliveryOutcome[] = [];
  const messages: MessagePort = {
    addIfAbsent: async () => true,
    hasExternalId: async () => false,
    hasPendingOutbound: async () => false,
    contactMessagesOf: async () => [],
    historyOf: async () => [],
    countAgentMessagesSince: async () => 0,
    findDelivery: async () => delivery,
    recordDelivery: async (_businessId, _messageId, outcome) => {
      recorded.push(outcome);
    },
    messagesOf: async () => [],
  };
  const connections: ChannelConnectionPort = {
    save: async () => {},
    list: async () => [],
    findById: async () => connection,
    findForWebhook: async () => null,
  };
  const credentials: CredentialPort = {
    list: async () => [],
    findById: async () => credential,
    save: async () => {},
    remove: async () => {},
  };
  const connector: ChannelConnector = {
    credentialType: 'evolution',
    normalizeInbound: () => ({ kind: 'call' }),
    statusOf: async () => 'connected',
    sendText: async (target, access, message) => {
      sent.push({ apiKey: access.secrets.apiKey, text: message.text });
      return sendText(target, access, message);
    },
  };
  const deliver = new DeliverMessage(
    new GetMessageDelivery(messages),
    new RecordMessageDelivery(messages),
    connections,
    new FindCredential(credentials),
    connector,
  );
  return { deliver, sent, recorded };
}

describe('DeliverMessage', () => {
  it('sends a pending message with the connection credential and records it as sent', async () => {
    const { deliver, sent, recorded } = deliverWith({
      delivery: pending,
      sendText: async () => ({ externalId: '3EB0ABC' }),
    });

    await deliver.execute({ businessId, messageId: pending.messageId });

    expect(sent).toEqual([{ apiKey: 'evo-api-key-123', text: 'Temos sim!' }]);
    expect(recorded).toEqual([{ status: 'sent', externalId: '3EB0ABC' }]);
  });

  it('does not send a message that is no longer pending', async () => {
    const { deliver, sent, recorded } = deliverWith({
      delivery: { ...pending, status: 'sent' },
      sendText: async () => ({ externalId: '3EB0ABC' }),
    });

    await deliver.execute({ businessId, messageId: pending.messageId });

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
      deliver.execute({ businessId, messageId: pending.messageId }),
    ).rejects.toBeInstanceOf(ChannelProviderUnavailableError);
    expect(recorded).toHaveLength(0);
  });
});
