import { Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { ChannelConnectionPort } from '../application/channel-connection.port.js';
import { ChannelConnection } from '../domain/channel-connection.entity.js';
import { channelConnections } from './channel-connections.schema.js';

type ChannelConnectionRow = typeof channelConnections.$inferSelect;

@Injectable()
export class ChannelConnectionRepository implements ChannelConnectionPort {
  constructor(private readonly database: DatabaseClient) {}

  async save(connection: ChannelConnection): Promise<void> {
    await this.database.db.insert(channelConnections).values(toRow(connection));
  }

  async list(): Promise<ChannelConnection[]> {
    const rows = await this.database.db
      .select()
      .from(channelConnections)
      .orderBy(channelConnections.createdAt);
    return rows.map(toEntity);
  }

  async findById(id: string): Promise<ChannelConnection | null> {
    const [row] = await this.database.db
      .select()
      .from(channelConnections)
      .where(eq(channelConnections.id, id));
    return row ? toEntity(row) : null;
  }
}

function toRow(connection: ChannelConnection): ChannelConnectionRow {
  return {
    id: connection.id,
    channel: connection.channel,
    connector: connection.connector,
    connectorSettings: connection.connectorSettings,
    credentialId: connection.credentialId,
    webhookTokenHash: connection.webhookTokenHash,
    createdAt: connection.createdAt,
    updatedAt: connection.updatedAt,
  };
}

function toEntity(row: ChannelConnectionRow): ChannelConnection {
  return new ChannelConnection(row);
}
