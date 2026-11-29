import { Injectable, Logger } from '@nestjs/common';
import {
  type ConversationHistoryMessage,
  ListConversationHistory,
} from '../../conversations/application/list-conversation-history.use-case.js';
import { agentInstructions } from '../domain/agent-instructions.js';
import type { AgentRun } from '../domain/agent-run.entity.js';
import { AgentNotFoundError } from '../domain/agent-not-found.error.js';
import { LlmProviderKeyMissingError } from '../domain/llm-provider-key-missing.error.js';
import { LlmProviderUnavailableError } from '../domain/llm-provider-unavailable.error.js';
import { AgentRunPort } from './agent-run.port.js';
import { AgentSkillPort } from './agent-skill.port.js';
import { AgentPort } from './agent.port.js';
import { DeliverAgentReply } from './deliver-agent-reply.use-case.js';
import { type LlmMessage, LlmProvider } from './llm-provider.port.js';

export type AgentRunExecuted =
  | { outcome: 'replied'; text: string }
  | { outcome: 'discarded'; reason: 'human_takeover' }
  | { outcome: 'failed'; reason: string };

@Injectable()
export class ExecuteAgentRun {
  private readonly logger = new Logger(ExecuteAgentRun.name);

  constructor(
    private readonly agents: AgentPort,
    private readonly agentSkills: AgentSkillPort,
    private readonly listConversationHistory: ListConversationHistory,
    private readonly llm: LlmProvider,
    private readonly agentRuns: AgentRunPort,
    private readonly deliverAgentReply: DeliverAgentReply,
  ) {}

  async execute(run: AgentRun): Promise<AgentRunExecuted> {
    try {
      const text = await this.reply(run);
      const delivered = await this.deliverAgentReply.execute({
        conversationId: run.conversationId,
        text,
      });
      if (delivered === 'owner_is_human') {
        await this.agentRuns.finish(run.discard('human_takeover'));
        this.logger.log('agent run discarded', {
          agentRunId: run.id,
          conversationId: run.conversationId,
          reason: 'human_takeover',
        });
        return { outcome: 'discarded', reason: 'human_takeover' };
      }
      await this.agentRuns.finish(run.complete());
      this.logger.log('agent run completed', {
        agentRunId: run.id,
        conversationId: run.conversationId,
        replyLength: text.length,
      });
      return { outcome: 'replied', text };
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

  private async reply(run: AgentRun): Promise<string> {
    const agent = await this.agents.findById(run.agentId);
    if (!agent) throw new AgentNotFoundError(run.agentId);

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
}

function toLlmMessage(message: ConversationHistoryMessage): LlmMessage {
  // The human answers from the business number, so for the model both humans and the agent are the assistant side.
  return {
    role: message.author === 'contact' ? 'user' : 'assistant',
    content: message.content,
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
