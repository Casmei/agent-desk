import { randomUUID, randomUUIDv7 } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { credentials } from '../../credentials/infrastructure/credentials.schema.js';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { DatabaseModule } from '../../../shared/database/database.module.js';
import { ChannelConnection } from '../domain/channel-connection.entity.js';
import { ChannelConnectionRepository } from './channel-connection.repository.js';
import { channelConnections } from './channel-connections.schema.js';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const credentialId = randomUUIDv7();

function evolutionConnection(): ChannelConnection {
  return ChannelConnection.register({
    businessId,
    channel: 'whatsapp',
    connector: 'evolution',
    connectorSettings: { instanceName: 'store' },
    credentialId,
  }).connection;
}

describe('ChannelConnectionRepository', () => {
  let app: INestApplication;
  let repository: ChannelConnectionRepository;
  let database: DatabaseClient;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule],
      providers: [ChannelConnectionRepository],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    repository = app.get(ChannelConnectionRepository);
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

  beforeEach(async () => {
    await database.db.delete(channelConnections);
    await database.db.delete(credentials);
    await database.db.insert(credentials).values({
      businessId,
      id: credentialId,
      type: 'evolution',
      name: 'Evolution da loja',
      settings: { baseUrl: 'http://localhost:8080' },
      secretsEncrypted: 'ad-v1-fake',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('lists a saved connection with its credential', async () => {
    const connection = evolutionConnection();

    await repository.save(connection);

    expect(await repository.list(businessId)).toContainEqual(connection);
  });

  it('finds a connection by id', async () => {
    const connection = evolutionConnection();
    await repository.save(connection);

    expect(await repository.findById(businessId, connection.id)).toEqual(
      connection,
    );
  });

  it('returns null for an unknown id', async () => {
    expect(await repository.findById(businessId, randomUUID())).toBeNull();
  });
});
