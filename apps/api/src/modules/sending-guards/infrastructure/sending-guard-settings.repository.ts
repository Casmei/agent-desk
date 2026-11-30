import { Injectable } from '@nestjs/common';
import { and, DrizzleQueryError, eq } from 'drizzle-orm';
import { DatabaseError } from 'pg';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { SendingGuardSettingsPort } from '../application/sending-guard-settings.port.js';
import { ChannelConnectionNotFoundError } from '../domain/channel-connection-not-found.error.js';
import { SendingGuardSettings } from '../domain/sending-guard-settings.entity.js';
import { sendingGuardSettings } from './sending-guard-settings.schema.js';

type SendingGuardSettingsRow = typeof sendingGuardSettings.$inferSelect;

const FOREIGN_KEY_VIOLATION = '23503';

@Injectable()
export class SendingGuardSettingsRepository implements SendingGuardSettingsPort {
  constructor(private readonly database: DatabaseClient) {}

  async findByChannelConnection(
    businessId: string,
    channelConnectionId: string,
  ): Promise<SendingGuardSettings | null> {
    const [row] = await this.database.db
      .select()
      .from(sendingGuardSettings)
      .where(
        and(
          eq(sendingGuardSettings.businessId, businessId),
          eq(sendingGuardSettings.channelConnectionId, channelConnectionId),
        ),
      );
    return row ? toEntity(row) : null;
  }

  async save(settings: SendingGuardSettings): Promise<void> {
    try {
      await this.database.db
        .insert(sendingGuardSettings)
        .values(toRow(settings))
        .onConflictDoUpdate({
          target: sendingGuardSettings.channelConnectionId,
          set: {
            automaticSendingPaused: settings.automaticSendingPaused,
            dailyLimit: settings.dailyLimit,
            timeZone: settings.timeZone,
            updatedAt: settings.updatedAt,
          },
        });
    } catch (error) {
      if (
        error instanceof DrizzleQueryError &&
        error.cause instanceof DatabaseError &&
        error.cause.code === FOREIGN_KEY_VIOLATION
      ) {
        throw new ChannelConnectionNotFoundError(settings.channelConnectionId);
      }
      throw error;
    }
  }
}

function toRow(settings: SendingGuardSettings): SendingGuardSettingsRow {
  return {
    id: settings.id,
    businessId: settings.businessId,
    channelConnectionId: settings.channelConnectionId,
    automaticSendingPaused: settings.automaticSendingPaused,
    dailyLimit: settings.dailyLimit,
    timeZone: settings.timeZone,
    createdAt: settings.createdAt,
    updatedAt: settings.updatedAt,
  };
}

function toEntity(row: SendingGuardSettingsRow): SendingGuardSettings {
  return new SendingGuardSettings(row);
}
