import { describe, expect, it } from 'vitest';
import type { FindAgentForNewConversations } from '../../agent/application/find-agent-for-new-conversations.use-case.js';
import type { OpenDebounceWindow } from '../../agent/application/open-debounce-window.use-case.js';
import type {
  RecordedInboundMessage,
  RecordInboundMessage,
  RecordInboundMessageInput,
} from '../../conversations/application/record-inbound-message.use-case.js';
import type {
  RecognizeEcho,
  RecognizeEchoInput,
} from '../../conversations/application/recognize-echo.use-case.js';
import { ChannelConnection } from '../domain/channel-connection.entity.js';
import type { ChannelInbound } from '../domain/channel-inbound.js';
import type { ChannelConnectionPort } from './channel-connection.port.js';
import type { ChannelConnector } from './channel-connector.port.js';
import { ReceiveChannelInbound } from './receive-channel-inbound.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const connection = new ChannelConnection({
  id: 'connection-id',
  businessId,
  channel: 'whatsapp',
  connector: 'evolution',
  connectorSettings: {},
  credentialId: 'credential-id',
  webhookTokenHash: 'unused',
  createdAt: new Date(),
  updatedAt: new Date(),
});

const contactMessage: ChannelInbound = {
  kind: 'contact_message',
  contactAddress: '100000000000001@lid',
  contactAlternativeAddress: undefined,
  contactDetails: { channel: 'whatsapp' },
  externalId: 'TESTMSG00000001',
  content: { type: 'text', text: 'Oi' },
  sentAt: new Date(1795800000 * 1000),
};

const ownMessage: ChannelInbound = {
  ...contactMessage,
  kind: 'own_message',
  externalId: 'SENTMSG00000001',
};

function receiveWith({
  inbound,
  agent,
  isEcho = true,
  result = {
    conversationId: 'conversation-id',
    ownerType: 'human',
    isNew: true,
  },
}: {
  inbound: ChannelInbound;
  agent: { agentId: string } | null;
  isEcho?: boolean;
  result?: RecordedInboundMessage;
}) {
  const normalized: unknown[] = [];
  const recorded: RecordInboundMessageInput[] = [];
  const openedWindows: string[] = [];
  const echoChecks: RecognizeEchoInput[] = [];
  const connector: ChannelConnector = {
    credentialType: 'evolution',
    normalizeInbound: (payload) => {
      normalized.push(payload);
      return inbound;
    },
    statusOf: async () => 'connected',
    sendText: async () => ({ externalId: 'unused' }),
    sendImage: async () => ({ externalId: 'unused' }),
  };
  const connections: ChannelConnectionPort = {
    save: async () => {},
    list: async () => [],
    findById: async () => null,
    findForWebhook: async () => connection,
  };
  const recordInboundMessage = {
    execute: async (input: RecordInboundMessageInput) => {
      recorded.push(input);
      return result;
    },
  } as unknown as RecordInboundMessage;
  const openDebounceWindow = {
    execute: async ({ conversationId }: { conversationId: string }) => {
      openedWindows.push(conversationId);
    },
  } as unknown as OpenDebounceWindow;
  const findAgentForNewConversations = {
    execute: async () => agent,
  } as unknown as FindAgentForNewConversations;
  const recognizeEcho = {
    execute: async (input: RecognizeEchoInput) => {
      echoChecks.push(input);
      return isEcho;
    },
  } as unknown as RecognizeEcho;
  return {
    receive: new ReceiveChannelInbound(
      connections,
      connector,
      recordInboundMessage,
      findAgentForNewConversations,
      openDebounceWindow,
      recognizeEcho,
    ),
    normalized,
    recorded,
    openedWindows,
    echoChecks,
  };
}

describe('ReceiveChannelInbound', () => {
  it('normalizes the payload with the channel connector', async () => {
    const { receive, normalized } = receiveWith({
      inbound: { kind: 'group' },
      agent: null,
    });
    const payload = { event: 'messages.upsert' };

    await receive.execute({ connectionId: 'connection-id', payload });

    expect(normalized).toEqual([payload]);
  });

  it('records the message in the business of the connection', async () => {
    const { receive, recorded } = receiveWith({
      inbound: contactMessage,
      agent: null,
    });

    await receive.execute({ connectionId: 'connection-id', payload: {} });

    expect(recorded[0]?.businessId).toBe(businessId);
  });

  it('gives a new conversation to the agent that takes new conversations', async () => {
    const { receive, recorded } = receiveWith({
      inbound: contactMessage,
      agent: { agentId: 'agent-id' },
    });

    await receive.execute({ connectionId: 'connection-id', payload: {} });

    expect(recorded[0]?.ownerOfNewConversation).toEqual({
      type: 'agent',
      agentId: 'agent-id',
    });
  });

  it('gives a new conversation to a human when no agent takes new conversations', async () => {
    const { receive, recorded } = receiveWith({
      inbound: contactMessage,
      agent: null,
    });

    await receive.execute({ connectionId: 'connection-id', payload: {} });

    expect(recorded[0]?.ownerOfNewConversation).toEqual({ type: 'human' });
  });

  it('opens the debounce window when the agent owns the conversation', async () => {
    const { receive, openedWindows } = receiveWith({
      inbound: contactMessage,
      agent: null,
      result: {
        conversationId: 'conversation-id',
        ownerType: 'agent',
        isNew: true,
      },
    });

    await receive.execute({ connectionId: 'connection-id', payload: {} });

    expect(openedWindows).toEqual(['conversation-id']);
  });

  it('leaves the debounce window alone when a human owns the conversation', async () => {
    const { receive, openedWindows } = receiveWith({
      inbound: contactMessage,
      agent: null,
      result: {
        conversationId: 'conversation-id',
        ownerType: 'human',
        isNew: true,
      },
    });

    await receive.execute({ connectionId: 'connection-id', payload: {} });

    expect(openedWindows).toEqual([]);
  });

  it('leaves the debounce window alone for a message recorded before', async () => {
    const { receive, openedWindows } = receiveWith({
      inbound: contactMessage,
      agent: null,
      result: {
        conversationId: 'conversation-id',
        ownerType: 'agent',
        isNew: false,
      },
    });

    await receive.execute({ connectionId: 'connection-id', payload: {} });

    expect(openedWindows).toEqual([]);
  });

  it('ignores an own message that is an echo', async () => {
    const { receive, echoChecks, recorded, openedWindows } = receiveWith({
      inbound: ownMessage,
      agent: { agentId: 'agent-id' },
    });

    await receive.execute({ connectionId: 'connection-id', payload: {} });

    expect(echoChecks).toEqual([
      {
        businessId,
        channelConnectionId: 'connection-id',
        contactAddress: '100000000000001@lid',
        externalId: 'SENTMSG00000001',
        content: { type: 'text', text: 'Oi' },
      },
    ]);
    expect(recorded).toEqual([]);
    expect(openedWindows).toEqual([]);
  });

  it('records an own message that is not an echo as sent by the human, without opening the debounce window', async () => {
    const { receive, recorded, openedWindows } = receiveWith({
      inbound: ownMessage,
      agent: { agentId: 'agent-id' },
      isEcho: false,
    });

    await receive.execute({ connectionId: 'connection-id', payload: {} });

    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toMatchObject({
      author: 'human',
      externalId: 'SENTMSG00000001',
      ownerOfNewConversation: { type: 'human' },
    });
    expect(openedWindows).toEqual([]);
  });
});
