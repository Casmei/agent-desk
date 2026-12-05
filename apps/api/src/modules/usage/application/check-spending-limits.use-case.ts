import { Injectable, Logger } from '@nestjs/common';
import { GetConversationDestination } from '../../conversations/application/get-conversation-destination.use-case.js';
import { HandOffConversation } from '../../conversations/application/hand-off-conversation.use-case.js';
import { GetSendingGuardSettings } from '../../sending-guards/application/get-sending-guard-settings.use-case.js';
import { EventPublisher } from '../../../shared/events/event-publisher.port.js';
import { startOfDayIn } from '../../../shared/time/start-of-day.js';
import { UsagePort } from './usage.port.js';

/** Which `SpendingLimit` was reached (the `scope` of SpendingLimitReached). */
export type SpendingLimitScope = 'conversation' | 'agent_daily';

export interface CheckSpendingLimitsInput {
  businessId: string;
  agentRunId: string;
  conversationId: string;
  agentId: string;
  /** Null means the agent has no such limit. */
  spendingLimitPerConversationMicroUsd: number | null;
  spendingLimitPerDayMicroUsd: number | null;
}

/** Goes in the handoff notice, so the team knows the contact got no answer. */
const SPENDING_LIMIT_SUMMARY =
  'O agente atingiu o limite de gasto e o cliente está sem resposta.';

/**
 * Checked before each call to the model (REQ-US-02, REQ-US-03). At a limit, it emits
 * SpendingLimitReached and hands the conversation over (REQ-US-04); null lets the call go.
 */
@Injectable()
export class CheckSpendingLimits {
  private readonly logger = new Logger(CheckSpendingLimits.name);

  constructor(
    private readonly usages: UsagePort,
    private readonly getConversationDestination: GetConversationDestination,
    private readonly getSendingGuardSettings: GetSendingGuardSettings,
    private readonly handOffConversation: HandOffConversation,
    private readonly events: EventPublisher,
  ) {}

  async execute(
    input: CheckSpendingLimitsInput,
  ): Promise<SpendingLimitScope | null> {
    const reached = await this.reachedLimit(input);
    if (!reached) return null;

    this.logger.warn('spending limit reached', {
      businessId: input.businessId,
      agentRunId: input.agentRunId,
      conversationId: input.conversationId,
      agentId: input.agentId,
      ...reached,
    });
    await this.events.publish({
      businessId: input.businessId,
      type: 'SpendingLimitReached',
      data: {
        scope: reached.scope,
        agentRunId: input.agentRunId,
        conversationId: input.conversationId,
        agentId: input.agentId,
        limitMicroUsd: reached.limitMicroUsd,
        spentMicroUsd: reached.spentMicroUsd,
      },
    });
    await this.handOffConversation.execute({
      businessId: input.businessId,
      conversationId: input.conversationId,
      reason: 'spending_limit_reached',
      summary: SPENDING_LIMIT_SUMMARY,
    });
    return reached.scope;
  }

  private async reachedLimit(input: CheckSpendingLimitsInput): Promise<{
    scope: SpendingLimitScope;
    limitMicroUsd: number;
    spentMicroUsd: number;
  } | null> {
    const perConversation = input.spendingLimitPerConversationMicroUsd;
    if (perConversation !== null) {
      const spent = await this.usages.costOfConversation(
        input.businessId,
        input.conversationId,
      );
      if (spent >= perConversation) {
        return {
          scope: 'conversation',
          limitMicroUsd: perConversation,
          spentMicroUsd: spent,
        };
      }
    }

    const perDay = input.spendingLimitPerDayMicroUsd;
    if (perDay !== null) {
      const spent = await this.usages.costOfAgentSince(
        input.businessId,
        input.agentId,
        await this.startOfTodayFor(input),
      );
      if (spent >= perDay) {
        return {
          scope: 'agent_daily',
          limitMicroUsd: perDay,
          spentMicroUsd: spent,
        };
      }
    }
    return null;
  }

  /** The day follows the time zone of the sending guards of the connection of the conversation. */
  private async startOfTodayFor({
    businessId,
    conversationId,
  }: CheckSpendingLimitsInput): Promise<Date> {
    const { channelConnectionId } =
      await this.getConversationDestination.execute({
        businessId,
        conversationId,
      });
    const { timeZone } = await this.getSendingGuardSettings.execute({
      businessId,
      channelConnectionId,
    });
    return startOfDayIn(timeZone, new Date());
  }
}
