import { describe, expect, it } from 'vitest';
import { Message } from './message.entity.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const received = {
  channelConnectionId: '00000000-0000-7000-8000-000000000001',
  conversationId: '00000000-0000-7000-8000-000000000002',
  externalId: 'TESTMSG00000001',
  sentAt: new Date(1795800000 * 1000),
};

describe('Message', () => {
  it('receives a contact message as inbound from the contact', () => {
    const message = Message.receive({
      businessId,
      ...received,
      content: { type: 'text', text: 'Oi, vocês têm esse produto?' },
    });

    expect(message).toMatchObject({
      ...received,
      direction: 'inbound',
      author: 'contact',
      status: 'received',
      content: 'Oi, vocês têm esse produto?',
    });
  });

  it('stores an audio message with a fixed content', () => {
    const message = Message.receive({
      businessId,
      ...received,
      content: { type: 'audio' },
    });

    expect(message.content).toBe('[mensagem em áudio]');
  });

  it('sends a message as outbound and pending, without an external id yet', () => {
    const message = Message.send({
      businessId,
      channelConnectionId: received.channelConnectionId,
      conversationId: received.conversationId,
      author: 'human',
      text: 'Temos sim!',
    });

    expect(message).toMatchObject({
      direction: 'outbound',
      author: 'human',
      status: 'pending',
      externalId: null,
      content: 'Temos sim!',
      attachment: null,
    });
  });

  it('sends an image with the text as its caption', () => {
    const message = Message.send({
      businessId,
      channelConnectionId: received.channelConnectionId,
      conversationId: received.conversationId,
      author: 'agent',
      text: '📱 Realme C71 128gb',
      image: {
        url: 'https://fotos.loja.com/realme-c71.jpeg',
        storageKey: `${businessId}/realme-c71`,
      },
    });

    expect(message).toMatchObject({
      content: '📱 Realme C71 128gb',
      attachment: {
        fileType: 'image',
        externalUrl: 'https://fotos.loja.com/realme-c71.jpeg',
        storageKey: `${businessId}/realme-c71`,
      },
    });
  });
});
