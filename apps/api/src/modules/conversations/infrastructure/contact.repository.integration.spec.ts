import { randomUUIDv7 } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { DatabaseModule } from '../../../shared/database/database.module.js';
import { channelConnections } from '../../channels/infrastructure/channel-connections.schema.js';
import { credentials } from '../../credentials/infrastructure/credentials.schema.js';
import { Contact } from '../domain/contact.entity.js';
import { ContactRepository } from './contact.repository.js';
import {
  contacts,
  conversationOwners,
  conversations,
} from './conversations.schema.js';

describe('ContactRepository', () => {
  let app: INestApplication;
  let repository: ContactRepository;
  let database: DatabaseClient;

  async function clearTables() {
    await database.db.delete(conversationOwners);
    await database.db.delete(conversations);
    await database.db.delete(contacts);
    await database.db.delete(channelConnections);
    await database.db.delete(credentials);
  }

  async function aConnection(): Promise<string> {
    const id = randomUUIDv7();
    const now = new Date();
    const credentialId = randomUUIDv7();
    await database.db.insert(credentials).values({
      id: credentialId,
      type: 'evolution',
      name: 'Evolution da loja',
      settings: {},
      secretsEncrypted: 'ad-v1-fake',
      createdAt: now,
      updatedAt: now,
    });
    await database.db.insert(channelConnections).values({
      id,
      channel: 'whatsapp',
      connector: 'evolution',
      connectorSettings: {},
      credentialId,
      webhookTokenHash: 'fake-hash',
      createdAt: now,
      updatedAt: now,
    });
    return id;
  }

  function aContact(channelConnectionId: string): Contact {
    return Contact.create({
      channelConnectionId,
      address: '100000000000001@lid',
      channelDetails: { channel: 'whatsapp', profileName: 'Contato Teste' },
    });
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule],
      providers: [ContactRepository],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    repository = app.get(ContactRepository);
    database = app.get(DatabaseClient);
  });

  beforeEach(clearTables);

  afterAll(async () => {
    await clearTables();
    await app.close();
  });

  it('keeps a single contact when the same address is added at the same time', async () => {
    const connectionId = await aConnection();

    const [first, second] = await Promise.all([
      repository.addIfAbsent(aContact(connectionId)),
      repository.addIfAbsent(aContact(connectionId)),
    ]);

    expect(first).toEqual(second);
    expect(await database.db.select().from(contacts)).toHaveLength(1);
  });

  it('finds a contact by its address within the connection', async () => {
    const connectionId = await aConnection();
    const otherConnectionId = await aConnection();
    const contact = await repository.addIfAbsent(aContact(connectionId));

    expect(
      await repository.findByAddress(connectionId, contact.address),
    ).toEqual(contact);
    expect(
      await repository.findByAddress(otherConnectionId, contact.address),
    ).toBeNull();
  });

  it('finds a contact by its id', async () => {
    const contact = await repository.addIfAbsent(aContact(await aConnection()));

    expect(await repository.findById(contact.id)).toEqual(contact);
  });
});
