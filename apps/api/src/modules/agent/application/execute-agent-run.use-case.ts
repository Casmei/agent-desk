import { Injectable, Logger } from '@nestjs/common';
import { ListContactMessages } from '../../conversations/application/list-contact-messages.use-case.js';
import {
  type ConversationHistoryMessage,
  ListConversationHistory,
} from '../../conversations/application/list-conversation-history.use-case.js';
import type { Agent } from '../domain/agent.entity.js';
import { agentInstructions } from '../domain/agent-instructions.js';
import { AUDIO_INDICATION } from '../domain/audio-indication.js';
import type {
  AgentRun,
  AgentRunDiscardReason,
} from '../domain/agent-run.entity.js';
import { AgentNotFoundError } from '../domain/agent-not-found.error.js';
import { LlmProviderKeyMissingError } from '../domain/llm-provider-key-missing.error.js';
import { LlmProviderUnavailableError } from '../domain/llm-provider-unavailable.error.js';
import { AgentRunPort } from './agent-run.port.js';
import { AgentSkillPort } from './agent-skill.port.js';
import { AgentPort } from './agent.port.js';
import { DeliverAgentReply } from './deliver-agent-reply.use-case.js';
import { type LlmMessage, LlmProvider } from './llm-provider.port.js';
import { OpenDebounceWindow } from './open-debounce-window.use-case.js';

export type AgentRunExecuted =
  | { outcome: 'replied'; text: string }
  | { outcome: 'discarded'; reason: AgentRunDiscardReason }
  | { outcome: 'failed'; reason: string };

@Injectable()
export class ExecuteAgentRun {
  private readonly logger = new Logger(ExecuteAgentRun.name);

  constructor(
    private readonly agents: AgentPort,
    private readonly agentSkills: AgentSkillPort,
    private readonly listConversationHistory: ListConversationHistory,
    private readonly listContactMessages: ListContactMessages,
    private readonly llm: LlmProvider,
    private readonly agentRuns: AgentRunPort,
    private readonly deliverAgentReply: DeliverAgentReply,
    private readonly openDebounceWindow: OpenDebounceWindow,
  ) {}

  async execute(run: AgentRun): Promise<AgentRunExecuted> {
    const executed = await this.executeOrFail(run);
    // Messages that arrived during the run still need an answer (REQ-AG-06).
    if (await this.hasNewContactMessage(run)) {
      await this.openDebounceWindow.execute({
        conversationId: run.conversationId,
      });
    }
    return executed;
  }

  private async executeOrFail(run: AgentRun): Promise<AgentRunExecuted> {
    try {
      return await this.replyAndDeliver(run);
    } catch (error) {
      if (!isExpectedFailure(error)) throw error;
      await this.agentRuns.finish(run.fail());
      this.logger.warn('agent run failed', {
        agentRunId: run.id,
        conversationId: run.conversationId,
        reason: error.name,
      });
      return { outcome: 'failed', reason: error.name };
    }
  }

  private async replyAndDeliver(run: AgentRun): Promise<AgentRunExecuted> {
    const agent = await this.agents.findById(run.agentId);
    if (!agent) throw new AgentNotFoundError(run.agentId);

    const text = await this.reply(run, agent);
    const interruptions = await this.agentRuns.consecutiveSupersededOf(
      run.conversationId,
    );
    const interruptible = interruptions < agent.maxInterruptions;
    if (interruptible && (await this.hasNewContactMessage(run))) {
      return this.discard(run, 'superseded_by_new_message');
    }

    const delivered = await this.deliverAgentReply.execute({
      conversationId: run.conversationId,
      text,
      interruptibleAfter: interruptible ? run.batchUntil : null,
    });
    if (delivered === 'owner_is_human') {
      return this.discard(run, 'human_takeover');
    }
    if (delivered === 'superseded') {
      return this.discard(run, 'superseded_by_new_message');
    }

    await this.agentRuns.finish(run.complete());
    this.logger.log('agent run completed', {
      agentRunId: run.id,
      conversationId: run.conversationId,
      replyLength: text.length,
    });
    return { outcome: 'replied', text };
  }

  private async reply(run: AgentRun, agent: Agent): Promise<string> {
    const skills = await this.agentSkills.skillsOf(agent.id);
    const history = await this.listConversationHistory.execute({
      conversationId: run.conversationId,
      until: run.batchUntil,
      limit: agent.historyMessageCount,
    });
    const completion = await this.llm.complete({
      model: agent.model,
      messages: [
        { role: 'system', content: agentInstructions(agent, skills) },
        ...history.map(toLlmMessage),
      ],
    });
    return completion.text;
  }

  private async discard(
    run: AgentRun,
    reason: AgentRunDiscardReason,
  ): Promise<AgentRunExecuted> {
    await this.agentRuns.finish(run.discard(reason));
    this.logger.log('agent run discarded', {
      agentRunId: run.id,
      conversationId: run.conversationId,
      reason,
    });
    return { outcome: 'discarded', reason };
  }

  private async hasNewContactMessage(run: AgentRun): Promise<boolean> {
    const messages = await this.listContactMessages.execute({
      conversationId: run.conversationId,
      sentAfter: run.batchUntil,
    });
    return messages.length > 0;
  }
}

function toLlmMessage(message: ConversationHistoryMessage): LlmMessage {
  // The human answers from the business number, so for the model both humans and the agent are the assistant side.
  return {
    role: message.author === 'contact' ? 'user' : 'assistant',
    content: message.isAudio ? AUDIO_INDICATION : message.content,
  };
}

function isExpectedFailure(
  error: unknown,
): error is
  | LlmProviderUnavailableError
  | LlmProviderKeyMissingError
  | AgentNotFoundError {
  return (
    error instanceof LlmProviderUnavailableError ||
    error instanceof LlmProviderKeyMissingError ||
    error instanceof AgentNotFoundError
  );
}
