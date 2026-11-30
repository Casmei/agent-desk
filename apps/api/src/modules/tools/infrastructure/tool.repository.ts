import { Injectable } from '@nestjs/common';
import { and, DrizzleQueryError, eq, inArray } from 'drizzle-orm';
import { DatabaseError } from 'pg';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { ToolPort } from '../application/tool.port.js';
import { Tool } from '../domain/tool.entity.js';
import { ToolNameTakenError } from '../domain/tool-name-taken.error.js';
import { tools } from './tools.schema.js';

type ToolRow = typeof tools.$inferSelect;

const UNIQUE_VIOLATION = '23505';

@Injectable()
export class ToolRepository implements ToolPort {
  constructor(private readonly database: DatabaseClient) {}

  async list(businessId: string): Promise<Tool[]> {
    const rows = await this.database.db
      .select()
      .from(tools)
      .where(eq(tools.businessId, businessId))
      .orderBy(tools.name);
    return rows.map(toEntity);
  }

  async findById(businessId: string, id: string): Promise<Tool | null> {
    const [row] = await this.database.db
      .select()
      .from(tools)
      .where(and(eq(tools.businessId, businessId), eq(tools.id, id)));
    return row ? toEntity(row) : null;
  }

  async findByIds(businessId: string, ids: string[]): Promise<Tool[]> {
    if (ids.length === 0) return [];
    const rows = await this.database.db
      .select()
      .from(tools)
      .where(and(eq(tools.businessId, businessId), inArray(tools.id, ids)));
    return rows.map(toEntity);
  }

  async save(tool: Tool): Promise<void> {
    const { id, createdAt, ...changes } = toRow(tool);
    try {
      await this.database.db
        .insert(tools)
        .values({ id, createdAt, ...changes })
        .onConflictDoUpdate({ target: tools.id, set: changes });
    } catch (error) {
      if (
        error instanceof DrizzleQueryError &&
        error.cause instanceof DatabaseError &&
        error.cause.code === UNIQUE_VIOLATION
      ) {
        throw new ToolNameTakenError(tool.name);
      }
      throw error;
    }
  }

  async remove(businessId: string, id: string): Promise<void> {
    await this.database.db
      .delete(tools)
      .where(and(eq(tools.businessId, businessId), eq(tools.id, id)));
  }
}

function toRow(tool: Tool): ToolRow {
  return {
    id: tool.id,
    businessId: tool.businessId,
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters,
    method: tool.method,
    url: tool.url,
    credentialId: tool.credentialId,
    createdAt: tool.createdAt,
    updatedAt: tool.updatedAt,
  };
}

function toEntity(row: ToolRow): Tool {
  return new Tool(row);
}
