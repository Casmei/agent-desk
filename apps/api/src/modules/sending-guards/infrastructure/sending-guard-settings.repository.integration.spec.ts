import { randomUUIDv7 } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { DatabaseModule } from '../../../shared/database/database.module.js';
import { channelConnections } from '../../channels/infrastructure/channel-connections.schema.js';
import { credentials } from '../../credentials/infrastructure/credentials.schema.js';
import { ChannelConnectionNotFoundError } from '../domain/channel-connection-not-found.error.js';
import { SendingGuardSettings } from '../domain/sending-guard-settings.entity.js';
import { SendingGuardSettingsRepository } from './sending-guard-settings.repository.js';
import { sendingGuardSettings } from './sending-guard-settings.schema.js';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

describe('SendingGuardSettingsRepository', () => {
  let app: INestApplication;
  let repository: SendingGuardSettingsRepository;
  let database: DatabaseClient;

  async function clearTables() {
    await database.db.delete(sendingGuardSettings);
    await database.db.delete(channelConnections);
    await database.db.delete(credentials);
  }

  async function aChannelConnection(): Promise<string> {
    const id = randomUUIDv7();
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

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule],
      providers: [SendingGuardSettingsRepository],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    repository = app.get(SendingGuardSettingsRepository);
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

  it('keeps one settings row per connection with the last saved values', async () => {
    const channelConnectionId = await aChannelConnection();
    const first = SendingGuardSettings.defaults({
      businessId,
      channelConnectionId: channelConnectionId,
    });
    await repository.save(first);

    await repository.save(first.update({ dailyLimit: 50 }));
    await repository.save(
      SendingGuardSettings.defaults({
        businessId,
        channelConnectionId: channelConnectionId,
      }).update({
        timeZone: 'America/Manaus',
      }),
    );

    const rows = await database.db.select().from(sendingGuardSettings);
    expect(rows).toHaveLength(1);
    expect(
      await repository.findByChannelConnection(businessId, channelConnectionId),
    ).toMatchObject({
      id: first.id,
      automaticSendingPaused: false,
      dailyLimit: 200,
      timeZone: 'America/Manaus',
    });
  });

  it('fails when the connection does not exist', async () => {
    await expect(
      repository.save(
        SendingGuardSettings.defaults({
          businessId,
          channelConnectionId: randomUUIDv7(),
        }),
      ),
    ).rejects.toBeInstanceOf(ChannelConnectionNotFoundError);
  });
});
