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

const credentialId = randomUUIDv7();

function evolutionConnection(): ChannelConnection {
  return ChannelConnection.register({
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
  });

  beforeEach(async () => {
    await database.db.delete(channelConnections);
    await database.db.delete(credentials);
    await database.db.insert(credentials).values({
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

    expect(await repository.list()).toContainEqual(connection);
  });

  it('finds a connection by id', async () => {
    const connection = evolutionConnection();
    await repository.save(connection);

    expect(await repository.findById(connection.id)).toEqual(connection);
  });

  it('returns null for an unknown id', async () => {
    expect(await repository.findById(randomUUID())).toBeNull();
  });
});
