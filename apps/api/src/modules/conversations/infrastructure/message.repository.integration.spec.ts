import { randomUUIDv7 } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { DatabaseModule } from '../../../shared/database/database.module.js';
import { channelConnections } from '../../channels/infrastructure/channel-connections.schema.js';
import { credentials } from '../../credentials/infrastructure/credentials.schema.js';
import { Contact } from '../domain/contact.entity.js';
import { Conversation } from '../domain/conversation.entity.js';
import { Message } from '../domain/message.entity.js';
import { ContactRepository } from './contact.repository.js';
import { ConversationRepository } from './conversation.repository.js';
import { MessageRepository } from './message.repository.js';
import {
  attachments,
  contacts,
  conversationOwners,
  conversations,
  messages,
} from './conversations.schema.js';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

describe('MessageRepository', () => {
  let app: INestApplication;
  let repository: MessageRepository;
  let database: DatabaseClient;

  async function clearTables() {
    await database.db.delete(messages);
    await database.db.delete(conversationOwners);
    await database.db.delete(conversations);
    await database.db.delete(contacts);
    await database.db.delete(channelConnections);
    await database.db.delete(credentials);
  }

  async function aConversation(): Promise<Conversation> {
    const channelConnectionId = randomUUIDv7();
    const now = new Date();
    const credentialId = randomUUIDv7();
    await database.db.insert(credentials).values({
      businessId,
      id: credentialId,
      type: 'evolution',
      name: 'Evolution da loja',
      settings: {},
      secretsEncrypted: 'ad-v1-fake',
      createdAt: now,
      updatedAt: now,
    });
    await database.db.insert(channelConnections).values({
      businessId,
      id: channelConnectionId,
      channel: 'whatsapp',
      connector: 'evolution',
      connectorSettings: {},
      credentialId,
      webhookTokenHash: 'fake-hash',
      createdAt: now,
      updatedAt: now,
    });
    const contact = await app.get(ContactRepository).addIfAbsent(
      Contact.create({
        businessId,
        channelConnectionId,
        address: '100000000000001@lid',
        channelDetails: { channel: 'whatsapp' },
      }),
    );
    return app.get(ConversationRepository).addIfAbsent(
      Conversation.start({
        businessId,
        channelConnectionId,
        contactId: contact.id,
        owner: { type: 'human' },
        lastMessageAt: new Date(),
      }),
    );
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule],
      providers: [MessageRepository, ContactRepository, ConversationRepository],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    repository = app.get(MessageRepository);
    database = app.get(DatabaseClient);
    await database.db
      .insert(businesses)
      .values({
        id: businessId,
        name: 'Loja',
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoNothing();
  });

  beforeEach(clearTables);

  afterAll(async () => {
    await clearTables();
    await app.close();
  });

  it('keeps a single message when the same external id is added at the same time', async () => {
    const conversation = await aConversation();
    const receive = () =>
      Message.receive({
        businessId,
        channelConnectionId: conversation.channelConnectionId,
        conversationId: conversation.id,
        externalId: 'TESTMSG00000001',
        content: { type: 'text', text: 'Oi' },
        sentAt: new Date(1795800000 * 1000),
      });

    await Promise.all([
      repository.addIfAbsent(receive()),
      repository.addIfAbsent(receive()),
    ]);

    expect(await database.db.select().from(messages)).toHaveLength(1);
  });

  it('lists the contact messages sent after a moment, oldest first', async () => {
    const conversation = await aConversation();
    const receive = (externalId: string, seconds: number) =>
      Message.receive({
        businessId,
        channelConnectionId: conversation.channelConnectionId,
        conversationId: conversation.id,
        externalId,
        content: { type: 'text', text: externalId },
        sentAt: new Date(1795800000_000 + seconds * 1000),
      });
    await repository.addIfAbsent(receive('late', 20));
    await repository.addIfAbsent(receive('early', 5));
    await repository.addIfAbsent(receive('before', 0));
    await repository.addIfAbsent(
      Message.send({
        businessId,
        channelConnectionId: conversation.channelConnectionId,
        conversationId: conversation.id,
        author: 'human',
        text: 'resposta do humano',
      }),
    );

    const listed = await repository.contactMessagesOf(
      businessId,
      conversation.id,
      new Date(1795800000_000),
    );

    expect(listed.map((message) => message.content)).toEqual(['early', 'late']);
  });

  it('reads the last messages of the conversation up to a moment, oldest first', async () => {
    const conversation = await aConversation();
    const receive = (externalId: string, seconds: number) =>
      Message.receive({
        businessId,
        channelConnectionId: conversation.channelConnectionId,
        conversationId: conversation.id,
        externalId,
        content: { type: 'text', text: externalId },
        sentAt: new Date(1795800000_000 + seconds * 1000),
      });
    for (const [externalId, seconds] of [
      ['first', 0],
      ['second', 10],
      ['third', 20],
      ['after', 30],
    ] as const) {
      await repository.addIfAbsent(receive(externalId, seconds));
    }

    const history = await repository.historyOf(
      businessId,
      conversation.id,
      new Date(1795800020_000),
      2,
    );

    expect(history).toEqual([
      {
        author: 'contact',
        content: 'second',
        isAudio: false,
        isImage: false,
        inReplyTo: null,
        sentAt: new Date(1795800010_000),
      },
      {
        author: 'contact',
        content: 'third',
        isAudio: false,
        isImage: false,
        inReplyTo: null,
        sentAt: new Date(1795800020_000),
      },
    ]);
  });

  it('tells which messages of the history are audios', async () => {
    const conversation = await aConversation();
    await repository.addIfAbsent(
      Message.receive({
        businessId,
        channelConnectionId: conversation.channelConnectionId,
        conversationId: conversation.id,
        externalId: 'AUDIO1',
        content: { type: 'audio' },
        sentAt: new Date(1795800000_000),
      }),
    );

    const [audio] = await repository.historyOf(
      businessId,
      conversation.id,
      new Date(1795800000_000),
      10,
    );

    expect(audio).toMatchObject({ author: 'contact', isAudio: true });
  });

  it('stores the image of a message and tells the history it is an image', async () => {
    const conversation = await aConversation();
    const image = Message.send({
      businessId,
      channelConnectionId: conversation.channelConnectionId,
      conversationId: conversation.id,
      author: 'agent',
      text: '📱 Realme C71 128gb',
      image: {
        url: 'https://fotos.loja.com/realme-c71.jpeg',
        storageKey: `${businessId}/realme-c71`,
      },
    });
    await repository.addIfAbsent(image);

    const [stored] = await repository.historyOf(
      businessId,
      conversation.id,
      image.sentAt,
      10,
    );
    const [attachment] = await database.db
      .select()
      .from(attachments)
      .where(eq(attachments.messageId, image.id));

    expect(stored).toMatchObject({
      author: 'agent',
      content: '📱 Realme C71 128gb',
      isImage: true,
    });
    expect(attachment).toMatchObject({
      businessId,
      fileType: 'image',
      externalUrl: 'https://fotos.loja.com/realme-c71.jpeg',
      storageKey: `${businessId}/realme-c71`,
    });
  });

  it('finds the image of a message to deliver, with the text as its caption', async () => {
    const conversation = await aConversation();
    const image = Message.send({
      businessId,
      channelConnectionId: conversation.channelConnectionId,
      conversationId: conversation.id,
      author: 'agent',
      text: '📱 Realme C71 128gb',
      image: {
        url: 'https://fotos.loja.com/realme-c71.jpeg',
        storageKey: null,
      },
    });
    await repository.addIfAbsent(image);

    expect(await repository.findDelivery(businessId, image.id)).toMatchObject({
      messageId: image.id,
      text: '📱 Realme C71 128gb',
      image: { url: 'https://fotos.loja.com/realme-c71.jpeg' },
      status: 'pending',
    });
  });

  it('counts the agent messages of the connection sent or waiting to be sent since a moment', async () => {
    const conversation = await aConversation();
    const send = (author: 'agent' | 'human') =>
      Message.send({
        businessId,
        channelConnectionId: conversation.channelConnectionId,
        conversationId: conversation.id,
        author,
        text: 'Oi',
      });
    const sent = send('agent');
    const failed = send('agent');
    await repository.addIfAbsent(sent);
    await repository.recordDelivery(businessId, sent.id, {
      status: 'sent',
      externalId: 'X1',
    });
    await repository.addIfAbsent(send('agent'));
    await repository.addIfAbsent(failed);
    await repository.recordDelivery(businessId, failed.id, {
      status: 'failed',
    });
    await repository.addIfAbsent(send('human'));

    expect(
      await repository.countAgentMessagesSince(
        businessId,
        conversation.channelConnectionId,
        new Date(Date.now() - 60_000),
      ),
    ).toBe(2);
    expect(
      await repository.countAgentMessagesSince(
        businessId,
        conversation.channelConnectionId,
        new Date(Date.now() + 60_000),
      ),
    ).toBe(0);
  });

  it('tells whether the connection has a message with an external id', async () => {
    const conversation = await aConversation();
    const sent = Message.send({
      businessId,
      channelConnectionId: conversation.channelConnectionId,
      conversationId: conversation.id,
      author: 'agent',
      text: 'Oi',
    });
    await repository.addIfAbsent(sent);
    await repository.recordDelivery(businessId, sent.id, {
      status: 'sent',
      externalId: 'SENTMSG00000001',
    });

    expect(
      await repository.hasExternalId(
        businessId,
        conversation.channelConnectionId,
        'SENTMSG00000001',
      ),
    ).toBe(true);
    expect(
      await repository.hasExternalId(
        businessId,
        randomUUIDv7(),
        'SENTMSG00000001',
      ),
    ).toBe(false);
    expect(
      await repository.hasExternalId(
        businessId,
        conversation.channelConnectionId,
        'PHONEMSG0000001',
      ),
    ).toBe(false);
  });

  it('finds the pending outbound message whose echo arrives before its external id is recorded', async () => {
    const conversation = await aConversation();
    const pending = Message.send({
      businessId,
      channelConnectionId: conversation.channelConnectionId,
      conversationId: conversation.id,
      author: 'agent',
      text: 'Temos sim!',
    });
    await repository.addIfAbsent(pending);
    const pendingOutbound = (text: string) =>
      repository.hasPendingOutbound({
        businessId,
        channelConnectionId: conversation.channelConnectionId,
        contactAddress: '100000000000001@lid',
        text,
      });

    expect(await pendingOutbound('Temos sim!')).toBe(true);
    expect(await pendingOutbound('Outro texto')).toBe(false);

    await repository.recordDelivery(businessId, pending.id, {
      status: 'sent',
      externalId: 'SENTMSG00000001',
    });

    expect(await pendingOutbound('Temos sim!')).toBe(false);
  });

  describe('a reply to an earlier message', () => {
    async function aPhotoAndItsReply() {
      const conversation = await aConversation();
      const photo = Message.send({
        businessId,
        channelConnectionId: conversation.channelConnectionId,
        conversationId: conversation.id,
        author: 'agent',
        text: 'iPhone 12 Pro Max 128gb',
        image: {
          url: 'https://fotos.loja.com/iphone-12.jpeg',
          storageKey: null,
        },
      });
      await repository.addIfAbsent(photo);
      await repository.recordDelivery(businessId, photo.id, {
        status: 'sent',
        externalId: '3EB0AGENTPHOTO01',
      });
      const reply = Message.receive({
        businessId,
        channelConnectionId: conversation.channelConnectionId,
        conversationId: conversation.id,
        externalId: 'TESTMSG00000010',
        content: { type: 'text', text: 'Gostei desse aqui' },
        inReplyToMessageId: photo.id,
        sentAt: new Date(photo.sentAt.getTime() + 60_000),
      });
      await repository.addIfAbsent(reply);
      return { conversation, photo, reply };
    }

    it('finds the message of the conversation by its external id', async () => {
      const { conversation, photo } = await aPhotoAndItsReply();

      expect(
        await repository.findIdByExternalId(
          businessId,
          conversation.id,
          '3EB0AGENTPHOTO01',
        ),
      ).toBe(photo.id);
      expect(
        await repository.findIdByExternalId(
          businessId,
          randomUUIDv7(),
          '3EB0AGENTPHOTO01',
        ),
      ).toBeNull();
    });

    it('tells the history which earlier message a message replies to', async () => {
      const { conversation, photo, reply } = await aPhotoAndItsReply();

      const history = await repository.historyOf(
        businessId,
        conversation.id,
        reply.sentAt,
        10,
      );

      expect(history.at(-1)?.inReplyTo).toEqual({
        id: photo.id,
        author: 'agent',
        content: 'iPhone 12 Pro Max 128gb',
        isAudio: false,
        isImage: true,
        sentAt: photo.sentAt,
      });
      expect(history[0]?.inReplyTo).toBeNull();
    });

    it('reads the replied message with the reply in the thread', async () => {
      const { conversation, photo } = await aPhotoAndItsReply();

      const [reply] = await repository.messagesOf({
        businessId,
        conversationId: conversation.id,
        before: null,
        limit: 1,
      });

      expect(reply?.inReplyTo).toMatchObject({
        id: photo.id,
        author: 'agent',
        isImage: true,
      });
    });
  });
});
