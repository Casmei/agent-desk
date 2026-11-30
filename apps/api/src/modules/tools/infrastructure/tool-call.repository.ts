import { Injectable } from '@nestjs/common';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { ToolCallPort } from '../application/tool-call.port.js';
import { ToolCall } from '../domain/tool-call.entity.js';
import { toolCalls } from './tool-calls.schema.js';

@Injectable()
export class ToolCallRepository implements ToolCallPort {
  constructor(private readonly database: DatabaseClient) {}

  async save(toolCall: ToolCall): Promise<void> {
    await this.database.db.insert(toolCalls).values({
      id: toolCall.id,
      businessId: toolCall.businessId,
      agentRunId: toolCall.agentRunId,
      toolId: toolCall.toolId,
      toolName: toolCall.toolName,
      arguments: toolCall.arguments,
      status: toolCall.status,
      response: toolCall.response,
      error: toolCall.error,
      durationMs: toolCall.durationMs,
      createdAt: toolCall.createdAt,
      updatedAt: toolCall.updatedAt,
    });
  }

  async findByAgentRunIds(
    businessId: string,
    agentRunIds: string[],
  ): Promise<ToolCall[]> {
    const rows = await this.database.db
      .select()
      .from(toolCalls)
      .where(
        and(
          eq(toolCalls.businessId, businessId),
          inArray(toolCalls.agentRunId, agentRunIds),
        ),
      )
      .orderBy(asc(toolCalls.createdAt), asc(toolCalls.id));
    return rows.map((row) => new ToolCall(row));
  }
}
