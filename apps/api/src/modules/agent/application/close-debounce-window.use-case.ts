import { Injectable, Logger } from '@nestjs/common';
import { GetConversationOwner } from '../../conversations/application/get-conversation-owner.use-case.js';
import { ListContactMessages } from '../../conversations/application/list-contact-messages.use-case.js';
import { AGENT_RUN_TIMEOUT_MS, AgentRun } from '../domain/agent-run.entity.js';
import { AgentRunPort } from './agent-run.port.js';
import {
  type AgentRunExecuted,
  ExecuteAgentRun,
} from './execute-agent-run.use-case.js';

export type DebounceWindowClosed =
  | {
      outcome: 'agent_run_started';
      agentRunId: string;
      messageIds: string[];
      executed: AgentRunExecuted;
    }
  | { outcome: 'owner_is_human' }
  | { outcome: 'no_new_message' }
  | { outcome: 'agent_run_in_progress' };

@Injectable()
export class CloseDebounceWindow {
  private readonly logger = new Logger(CloseDebounceWindow.name);

  constructor(
    private readonly getConversationOwner: GetConversationOwner,
    private readonly listContactMessages: ListContactMessages,
    private readonly agentRuns: AgentRunPort,
    private readonly executeAgentRun: ExecuteAgentRun,
  ) {}

  async execute({
    businessId,
    conversationId,
  }: {
    businessId: string;
    conversationId: string;
  }): Promise<DebounceWindowClosed> {
    const closed = await this.close(businessId, conversationId);
    this.logger.log('debounce window closed', {
      businessId,
      conversationId,
      outcome: closed.outcome,
      ...(closed.outcome === 'agent_run_started' && {
        agentRunId: closed.agentRunId,
        messageCount: closed.messageIds.length,
      }),
    });
    return closed;
  }

  private async close(
    businessId: string,
    conversationId: string,
  ): Promise<DebounceWindowClosed> {
    // The owner may have changed while the window was open (REQ-AG-04).
    const owner = await this.getConversationOwner.execute({
      businessId,
      conversationId,
    });
    if (owner.type !== 'agent') return { outcome: 'owner_is_human' };

    const lastRun = await this.agentRuns.lastOf(businessId, conversationId);
    const batch = await this.listContactMessages.execute({
      businessId,
      conversationId,
      sentAfter: lastRun?.batchUntil ?? null,
    });
    const last = batch.at(-1);
    if (!last) return { outcome: 'no_new_message' };

    await this.agentRuns.failStale(
      businessId,
      conversationId,
      new Date(Date.now() - AGENT_RUN_TIMEOUT_MS),
    );
    const run = AgentRun.start({
      businessId,
      conversationId,
      agentId: owner.agentId,
      batchUntil: last.sentAt,
    });
    if (!(await this.agentRuns.startIfIdle(run))) {
      return { outcome: 'agent_run_in_progress' };
    }
    const executed = await this.executeAgentRun.execute(run);
    return {
      outcome: 'agent_run_started',
      agentRunId: run.id,
      messageIds: batch.map((message) => message.id),
      executed,
    };
  }
}
