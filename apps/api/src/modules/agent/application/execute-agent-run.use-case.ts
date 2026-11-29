import { Injectable, Logger } from '@nestjs/common';
import { ListContactMessages } from '../../conversations/application/list-contact-messages.use-case.js';
import {
  type ConversationHistoryMessage,
  ListConversationHistory,
} from '../../conversations/application/list-conversation-history.use-case.js';
import { GetConversationContact } from '../../conversations/application/get-conversation-contact.use-case.js';
import { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import { CallTool } from '../../tools/application/call-tool.use-case.js';
import type { ToolOutput } from '../../tools/application/tool.port.js';
import type { Agent } from '../domain/agent.entity.js';
import { agentInstructions } from '../domain/agent-instructions.js';
import { AUDIO_INDICATION } from '../domain/audio-indication.js';
import type {
  AgentRun,
  AgentRunDiscardReason,
} from '../domain/agent-run.entity.js';
import { AgentNotFoundError } from '../domain/agent-not-found.error.js';
import { LlmCredentialMissingError } from '../domain/llm-credential-missing.error.js';
import { LlmProviderUnavailableError } from '../domain/llm-provider-unavailable.error.js';
import { AgentRunPort } from './agent-run.port.js';
import { AgentSkillPort } from './agent-skill.port.js';
import { AgentPort } from './agent.port.js';
import {
  type AgentReplyDelivered,
  DeliverAgentReply,
} from './deliver-agent-reply.use-case.js';
import { ListAgentTools } from './list-agent-tools.use-case.js';
import {
  type LlmMessage,
  LlmProvider,
  type LlmToolCall,
  type LlmToolDefinition,
} from './llm-provider.port.js';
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
    private readonly listAgentTools: ListAgentTools,
    private readonly listConversationHistory: ListConversationHistory,
    private readonly listContactMessages: ListContactMessages,
    private readonly getConversationContact: GetConversationContact,
    private readonly findCredential: FindCredential,
    private readonly llm: LlmProvider,
    private readonly callTool: CallTool,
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
    if (text === null) return this.discard(run, 'max_iterations_reached');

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
    if (delivered !== 'sent') {
      return this.discard(run, DISCARD_REASON[delivered]);
    }

    await this.agentRuns.finish(run.complete());
    this.logger.log('agent run completed', {
      agentRunId: run.id,
      conversationId: run.conversationId,
      replyLength: text.length,
    });
    return { outcome: 'replied', text };
  }

  /** The final text of the model, or null when it still asks for a tool at the last iteration. */
  private async reply(run: AgentRun, agent: Agent): Promise<string | null> {
    const credential = agent.credentialId
      ? await this.findCredential.execute({
          credentialId: agent.credentialId,
          type: this.llm.credentialType,
        })
      : null;
    if (!credential) throw new LlmCredentialMissingError(agent.id);

    const skills = await this.agentSkills.skillsOf(agent.id);
    const history = await this.listConversationHistory.execute({
      conversationId: run.conversationId,
      until: run.batchUntil,
      limit: agent.historyMessageCount,
    });
    const tools = await this.listAgentTools.execute({ agentId: agent.id });
    const messages: LlmMessage[] = [
      { role: 'system', content: agentInstructions(agent, skills) },
      ...history.map(toLlmMessage),
    ];

    for (let iteration = 1; iteration <= agent.maxIterations; iteration++) {
      const completion = await this.llm.complete({
        credential,
        model: agent.model,
        messages: [...messages],
        tools: tools.map(toLlmTool),
      });
      if (completion.toolCalls.length === 0) return completion.text;
      if (iteration === agent.maxIterations) break;

      messages.push({
        role: 'assistant',
        content: completion.text,
        toolCalls: completion.toolCalls,
      });
      for (const call of completion.toolCalls) {
        messages.push({
          role: 'tool',
          toolCallId: call.id,
          content: await this.resultOf(call, tools, run),
        });
      }
    }
    return null;
  }

  private async resultOf(
    call: LlmToolCall,
    tools: ToolOutput[],
    run: AgentRun,
  ): Promise<string> {
    const tool = tools.find((candidate) => candidate.name === call.name);
    if (!tool) return JSON.stringify({ error: `unknown tool ${call.name}` });

    const contact = await this.getConversationContact.execute({
      conversationId: run.conversationId,
    });
    const { content } = await this.callTool.execute({
      toolId: tool.id,
      arguments: call.arguments,
      agentRunId: run.id,
      conversation: { id: run.conversationId },
      contact,
    });
    return content;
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

const DISCARD_REASON: Record<
  Exclude<AgentReplyDelivered, 'sent'>,
  AgentRunDiscardReason
> = {
  owner_is_human: 'human_takeover',
  superseded: 'superseded_by_new_message',
  sending_paused: 'sending_paused',
  daily_limit_reached: 'daily_limit_reached',
};

function toLlmTool(tool: ToolOutput): LlmToolDefinition {
  return {
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters,
  };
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
  LlmProviderUnavailableError | LlmCredentialMissingError | AgentNotFoundError {
  return (
    error instanceof LlmProviderUnavailableError ||
    error instanceof LlmCredentialMissingError ||
    error instanceof AgentNotFoundError
  );
}
