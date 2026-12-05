import { Injectable, Logger } from '@nestjs/common';
import { ListContactMessages } from '../../conversations/application/list-contact-messages.use-case.js';
import { ListConversationHistory } from '../../conversations/application/list-conversation-history.use-case.js';
import { GetConversationContact } from '../../conversations/application/get-conversation-contact.use-case.js';
import {
  HandOffConversation,
  type HandoffReason,
} from '../../conversations/application/hand-off-conversation.use-case.js';
import { EventPublisher } from '../../../shared/events/event-publisher.port.js';
import {
  HANDOFF_REQUEST_REASONS,
  HANDOFF_TO_HUMAN,
  HANDOFF_TO_HUMAN_TOOL,
} from '../../tools/application/built-in-tools.js';
import { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import { FindViolatedTerms } from '../../content-guard/application/find-violated-terms.use-case.js';
import { CheckSpendingLimits } from '../../usage/application/check-spending-limits.use-case.js';
import { RecordUsage } from '../../usage/application/record-usage.use-case.js';
import { CallTool } from '../../tools/application/call-tool.use-case.js';
import {
  ListToolCallsByAgentRuns,
  type ToolCallOutput,
} from '../../tools/application/list-tool-calls-by-agent-runs.use-case.js';
import type { ToolOutput } from '../../tools/application/tool.port.js';
import type { Agent } from '../domain/agent.entity.js';
import {
  AgentContext,
  type AgentContextEntry,
  type ContextToolCall,
} from '../domain/agent-context.js';
import type {
  AgentRun,
  AgentRunDiscardReason,
} from '../domain/agent-run.entity.js';
import { AgentNotFoundError } from '../domain/agent-not-found.error.js';
import { InvalidAgentReplyError } from '../domain/invalid-agent-reply.error.js';
import { LlmCredentialMissingError } from '../domain/llm-credential-missing.error.js';
import { LlmProviderUnavailableError } from '../domain/llm-provider-unavailable.error.js';
import {
  REPLY_FORMAT,
  type ReplyPart,
  replyParts,
} from '../domain/reply-parts.js';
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

/**
 * What the model ended with: a reply, a handoff it asked for, a tool still wanted at the last
 * iteration, a spending limit reached, or a reply that still had forbidden terms.
 */
type ModelOutcome =
  | { kind: 'reply'; parts: ReplyPart[]; droppedImages: string[] }
  | {
      kind: 'handoff';
      reason: (typeof HANDOFF_REQUEST_REASONS)[number];
      summary: string | null;
    }
  | { kind: 'max_iterations_reached' }
  | { kind: 'spending_limit_reached' }
  | { kind: 'blocked'; terms: string[] };

export type AgentRunExecuted =
  | { outcome: 'replied'; parts: ReplyPart[] }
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
    private readonly listToolCallsByAgentRuns: ListToolCallsByAgentRuns,
    private readonly agentRuns: AgentRunPort,
    private readonly deliverAgentReply: DeliverAgentReply,
    private readonly openDebounceWindow: OpenDebounceWindow,
    private readonly handOffConversation: HandOffConversation,
    private readonly events: EventPublisher,
    private readonly recordUsage: RecordUsage,
    private readonly checkSpendingLimits: CheckSpendingLimits,
    private readonly findViolatedTerms: FindViolatedTerms,
  ) {}

  async execute(run: AgentRun): Promise<AgentRunExecuted> {
    const executed = await this.executeOrFail(run);
    // Messages that arrived during the run still need an answer (REQ-AG-06).
    if (await this.hasNewContactMessage(run)) {
      await this.openDebounceWindow.execute({
        businessId: run.businessId,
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
      await this.events.publish({
        businessId: run.businessId,
        type: 'AgentRunFailed',
        data: {
          agentRunId: run.id,
          conversationId: run.conversationId,
          reason: error.name,
        },
      });
      this.logger.warn('agent run failed', {
        businessId: run.businessId,
        agentRunId: run.id,
        conversationId: run.conversationId,
        reason: error.name,
      });
      // A failure such as a broken model repeats on every message, so a person takes over.
      await this.handOff(run, 'agent_run_failed', AGENT_RUN_FAILED_SUMMARY);
      return { outcome: 'failed', reason: error.name };
    }
  }

  private async replyAndDeliver(run: AgentRun): Promise<AgentRunExecuted> {
    const agent = await this.agents.findById(run.businessId, run.agentId);
    if (!agent) throw new AgentNotFoundError(run.agentId);

    const outcome = await this.reply(run, agent);
    if (outcome.kind === 'handoff') {
      await this.handOff(run, outcome.reason, outcome.summary);
      return this.discard(run, 'handoff_requested');
    }
    if (outcome.kind === 'max_iterations_reached') {
      await this.handOff(run, 'max_iterations_reached', null);
      return this.discard(run, 'max_iterations_reached');
    }
    // CheckSpendingLimits already handed the conversation over.
    if (outcome.kind === 'spending_limit_reached') {
      return this.discard(run, 'spending_limit_reached');
    }
    if (outcome.kind === 'blocked') {
      await this.events.publish({
        businessId: run.businessId,
        type: 'MessageBlocked',
        data: {
          agentRunId: run.id,
          conversationId: run.conversationId,
          terms: outcome.terms,
        },
      });
      await this.handOff(run, 'message_blocked', MESSAGE_BLOCKED_SUMMARY);
      return this.discard(run, 'message_blocked');
    }
    const { parts, droppedImages } = outcome;
    if (droppedImages.length > 0) {
      this.logger.warn('agent reply images dropped', {
        businessId: run.businessId,
        agentRunId: run.id,
        conversationId: run.conversationId,
        droppedImages: droppedImages.length,
        droppedImageUrls: droppedImages,
      });
    }

    const interruptible = await this.canBeInterrupted(run, agent);
    if (interruptible && (await this.hasNewContactMessage(run))) {
      return this.discard(run, 'superseded_by_new_message');
    }

    const delivered = await this.deliverAgentReply.execute({
      businessId: run.businessId,
      conversationId: run.conversationId,
      parts,
      interruptibleAfter: interruptible ? run.batchUntil : null,
    });
    if (delivered !== 'sent') {
      return this.discard(run, DISCARD_REASON[delivered]);
    }

    await this.agentRuns.finish(run.complete());
    this.logger.log('agent run completed', {
      businessId: run.businessId,
      agentRunId: run.id,
      conversationId: run.conversationId,
      replyParts: parts.length,
    });
    return { outcome: 'replied', parts };
  }

  /** Whether a newer contact message may still replace this reply (REQ-AG-06 interruption limit). */
  private async canBeInterrupted(
    run: AgentRun,
    agent: Agent,
  ): Promise<boolean> {
    const interruptions = await this.agentRuns.consecutiveSupersededOf(
      run.businessId,
      run.conversationId,
    );
    return interruptions < agent.maxInterruptions;
  }

  private async llmCredentialOf(agent: Agent) {
    if (!agent.credentialId) throw new LlmCredentialMissingError(agent.id);
    const credential = await this.findCredential.execute({
      businessId: agent.businessId,
      credentialId: agent.credentialId,
      type: this.llm.credentialType,
    });
    if (!credential) throw new LlmCredentialMissingError(agent.id);
    return credential;
  }

  private async handOff(
    run: AgentRun,
    reason: HandoffReason,
    summary: string | null,
  ): Promise<void> {
    await this.handOffConversation.execute({
      businessId: run.businessId,
      conversationId: run.conversationId,
      reason,
      summary,
    });
  }

  /**
   * The final text of the model comes with every tool result it saw: the images it may send come
   * from them. A reply with forbidden terms gets one rewrite, which counts as an iteration (REQ-CG-04).
   */
  private async reply(run: AgentRun, agent: Agent): Promise<ModelOutcome> {
    const credential = await this.llmCredentialOf(agent);
    const skills = await this.agentSkills.skillsOf(agent.businessId, agent.id);
    const history = await this.listConversationHistory.execute({
      businessId: run.businessId,
      conversationId: run.conversationId,
      until: run.batchUntil,
      limit: agent.historyMessageCount,
    });
    const tools = await this.listAgentTools.execute({
      businessId: agent.businessId,
      agentId: agent.id,
    });
    const context = AgentContext.build({
      agent,
      skills,
      history,
      toolCalls: await this.pastToolCallsOf(run, history[0]?.sentAt),
    });
    const messages = context.entries.flatMap(toLlmMessages);
    let rewritten = false;

    for (let iteration = 1; iteration <= agent.maxIterations; iteration++) {
      const limitReached = await this.checkSpendingLimits.execute({
        businessId: run.businessId,
        agentRunId: run.id,
        conversationId: run.conversationId,
        agentId: agent.id,
        spendingLimitPerConversationMicroUsd:
          agent.spendingLimitPerConversationMicroUsd,
        spendingLimitPerDayMicroUsd: agent.spendingLimitPerDayMicroUsd,
      });
      if (limitReached) return { kind: 'spending_limit_reached' };

      const completion = await this.llm.complete({
        credential,
        model: agent.model,
        messages: [...messages],
        tools: [...tools.map(toLlmTool), HANDOFF_TO_HUMAN_TOOL],
        replyFormat: REPLY_FORMAT,
      });
      await this.recordUsage.execute({
        businessId: run.businessId,
        agentRunId: run.id,
        conversationId: run.conversationId,
        agentId: agent.id,
        ...completion.usage,
      });
      const handoff = completion.toolCalls.find(
        (call) => call.name === HANDOFF_TO_HUMAN,
      );
      if (handoff) return handoffOf(handoff);
      if (completion.toolCalls.length === 0) {
        const reply = replyParts(completion.text, toolResultsOf(messages));
        const terms = await this.findViolatedTerms.execute({
          businessId: run.businessId,
          texts: reply.parts.map(textOf),
        });
        if (terms.length === 0) return { kind: 'reply', ...reply };
        if (rewritten || iteration === agent.maxIterations) {
          return { kind: 'blocked', terms };
        }
        rewritten = true;
        messages.push(
          { role: 'assistant', content: completion.text },
          { role: 'user', content: rewriteRequestOf(terms) },
        );
        continue;
      }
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
    return { kind: 'max_iterations_reached' };
  }

  /** The calls of the completed runs since the oldest message of the history (ADR 0027). */
  private async pastToolCallsOf(
    run: AgentRun,
    since: Date | undefined,
  ): Promise<ContextToolCall[]> {
    if (!since) return [];
    const runs = await this.agentRuns.findCompletedSince(
      run.businessId,
      run.conversationId,
      since,
    );
    const calls = await this.listToolCallsByAgentRuns.execute({
      businessId: run.businessId,
      agentRunIds: runs.map((completed) => completed.id),
    });
    return calls.map(toContextToolCall);
  }

  private async resultOf(
    call: LlmToolCall,
    tools: ToolOutput[],
    run: AgentRun,
  ): Promise<string> {
    const tool = tools.find((candidate) => candidate.name === call.name);
    if (!tool) return JSON.stringify({ error: `unknown tool ${call.name}` });

    const contact = await this.getConversationContact.execute({
      businessId: run.businessId,
      conversationId: run.conversationId,
    });
    const { content } = await this.callTool.execute({
      businessId: run.businessId,
      toolId: tool.id,
      arguments: call.arguments,
      agentRunId: run.id,
      conversation: { id: run.conversationId },
      // The documented body of a tool call carries only these fields of the contact.
      contact: { id: contact.id, address: contact.address, name: contact.name },
    });
    return content;
  }

  private async discard(
    run: AgentRun,
    reason: AgentRunDiscardReason,
  ): Promise<AgentRunExecuted> {
    await this.agentRuns.finish(run.discard(reason));
    this.logger.log('agent run discarded', {
      businessId: run.businessId,
      agentRunId: run.id,
      conversationId: run.conversationId,
      reason,
    });
    return { outcome: 'discarded', reason };
  }

  private async hasNewContactMessage(run: AgentRun): Promise<boolean> {
    const messages = await this.listContactMessages.execute({
      businessId: run.businessId,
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

/** Goes in the handoff notice, so the team knows the contact got no answer. */
const AGENT_RUN_FAILED_SUMMARY =
  'O agente não conseguiu responder e o cliente está sem resposta.';
const MESSAGE_BLOCKED_SUMMARY =
  'A resposta do agente tinha termos da lista negra e não foi enviada. O cliente está sem resposta.';

function rewriteRequestOf(terms: string[]): string {
  const quoted = terms.map((term) => `"${term}"`).join(', ');
  return `[Sua resposta não foi enviada porque tem termos proibidos: ${quoted}. Reescreva a resposta sem eles.]`;
}

function textOf(part: ReplyPart): string {
  return part.type === 'text' ? part.text : part.caption;
}

// The model may send a reason outside the list or no summary; the handoff happens anyway.
function handoffOf(call: LlmToolCall): ModelOutcome {
  const { reason, summary } = call.arguments;
  return {
    kind: 'handoff',
    reason:
      HANDOFF_REQUEST_REASONS.find((known) => known === reason) ??
      'agent_cannot_help',
    summary: typeof summary === 'string' && summary ? summary : null,
  };
}

function toolResultsOf(messages: LlmMessage[]): string[] {
  return messages.flatMap((message) =>
    message.role === 'tool' ? [message.content] : [],
  );
}

function toLlmTool(tool: ToolOutput): LlmToolDefinition {
  return {
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters,
  };
}

function toContextToolCall(call: ToolCallOutput): ContextToolCall {
  return {
    id: call.id,
    toolName: call.toolName,
    arguments: call.arguments,
    status: call.status,
    response: call.response,
    error: call.error,
    calledAt: call.createdAt,
  };
}

function toLlmMessages(entry: AgentContextEntry): LlmMessage[] {
  switch (entry.kind) {
    case 'instructions':
      return [{ role: 'system', content: entry.text }];
    case 'contact_message':
      return [{ role: 'user', content: entry.text }];
    case 'reply':
      return [{ role: 'assistant', content: entry.text }];
    case 'tool_call':
      return [
        {
          role: 'assistant',
          content: '',
          toolCalls: [
            { id: entry.id, name: entry.toolName, arguments: entry.arguments },
          ],
        },
        { role: 'tool', toolCallId: entry.id, content: entry.result },
      ];
  }
}

function isExpectedFailure(
  error: unknown,
): error is
  | LlmProviderUnavailableError
  | LlmCredentialMissingError
  | AgentNotFoundError
  | InvalidAgentReplyError {
  return (
    error instanceof LlmProviderUnavailableError ||
    error instanceof InvalidAgentReplyError ||
    error instanceof LlmCredentialMissingError ||
    error instanceof AgentNotFoundError
  );
}
