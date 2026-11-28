import { randomUUIDv7 } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { DatabaseModule } from '../../../shared/database/database.module.js';
import { channelConnections } from '../../channels/infrastructure/channel-connections.schema.js';
import { Contact } from '../domain/contact.entity.js';
import { Conversation } from '../domain/conversation.entity.js';
import { ContactRepository } from './contact.repository.js';
import { ConversationRepository } from './conversation.repository.js';
import { contacts, conversations } from './conversations.schema.js';

describe('ConversationRepository', () => {
  let app: INestApplication;
  let repository: ConversationRepository;
  let contactRepository: ContactRepository;
  let database: DatabaseClient;

  async function clearTables() {
    await database.db.delete(conversations);
    await database.db.delete(contacts);
    await database.db.delete(channelConnections);
  }

  async function aContact(): Promise<Contact> {
    const channelConnectionId = randomUUIDv7();
    const now = new Date();
    await database.db.insert(channelConnections).values({
      id: channelConnectionId,
      channel: 'whatsapp',
      connector: 'evolution',
      connectorSettings: {},
      connectorSecretsEncrypted: 'ad-v1-fake',
      webhookTokenHash: 'fake-hash',
      createdAt: now,
      updatedAt: now,
    });
    return contactRepository.addIfAbsent(
      Contact.create({
        channelConnectionId,
        address: '100000000000001@lid',
        channelDetails: { channel: 'whatsapp' },
      }),
    );
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule],
      providers: [ConversationRepository, ContactRepository],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    repository = app.get(ConversationRepository);
    contactRepository = app.get(ContactRepository);
    database = app.get(DatabaseClient);
  });

  beforeEach(clearTables);

  afterAll(async () => {
    await clearTables();
    await app.close();
  });

  it('keeps a single conversation when the same contact starts one at the same time', async () => {
    const contact = await aContact();
    const start = () =>
      Conversation.start({
        channelConnectionId: contact.channelConnectionId,
        contactId: contact.id,
      });

    const [first, second] = await Promise.all([
      repository.addIfAbsent(start()),
      repository.addIfAbsent(start()),
    ]);

    expect(first).toEqual(second);
    expect(await database.db.select().from(conversations)).toHaveLength(1);
  });
});
