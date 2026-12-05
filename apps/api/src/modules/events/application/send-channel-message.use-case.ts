import { Injectable, Logger } from '@nestjs/common';
import { GetConversationContact } from '../../conversations/application/get-conversation-contact.use-case.js';
import { GetConversationDestination } from '../../conversations/application/get-conversation-destination.use-case.js';
import { SendMessageToAddress } from '../../conversations/application/send-message-to-address.use-case.js';
import { FindViolatedTerms } from '../../content-guard/application/find-violated-terms.use-case.js';
import { CheckSendingGuards } from '../../sending-guards/application/check-sending-guards.use-case.js';
import type { DomainEvent } from '../../../shared/events/event-publisher.port.js';
import type { EventSubscription } from '../domain/event-subscription.entity.js';
import { renderTextTemplate } from '../domain/text-template.js';

/**
 * The send_channel_message action (REQ-EV-03): the text of the template goes to the address,
 * through the connection of the conversation of the event, past the forbidden terms and then the
 * sending guards.
 * Blocked or without an address, nothing is sent and nothing is retried.
 */
@Injectable()
export class SendChannelMessage {
  private readonly logger = new Logger(SendChannelMessage.name);

  constructor(
    private readonly getConversationDestination: GetConversationDestination,
    private readonly getConversationContact: GetConversationContact,
    private readonly findViolatedTerms: FindViolatedTerms,
    private readonly checkSendingGuards: CheckSendingGuards,
    private readonly sendMessageToAddress: SendMessageToAddress,
  ) {}

  async execute(
    subscription: EventSubscription,
    event: DomainEvent,
  ): Promise<void> {
    const { settings } = subscription;
    if (settings.action !== 'send_channel_message') return;
    const fields = {
      businessId: event.businessId,
      eventId: event.id,
      subscriptionId: subscription.id,
    };
    if (!settings.address) {
      this.logger.warn('channel message skipped: no address', fields);
      return;
    }

    const conversationId = String(event.data.conversationId);
    const { channelConnectionId } =
      await this.getConversationDestination.execute({
        businessId: event.businessId,
        conversationId,
      });
    const contact = await this.getConversationContact.execute({
      businessId: event.businessId,
      conversationId,
    });
    const text = renderTextTemplate(settings.textTemplate, {
      type: event.type,
      occurredAt: event.occurredAt,
      data: event.data,
      contact: { name: contact.name, phone: contact.phone },
    });
    const terms = await this.findViolatedTerms.execute({
      businessId: event.businessId,
      texts: [text],
    });
    if (terms.length > 0) {
      this.logger.warn('channel message blocked', {
        ...fields,
        reason: 'forbidden_terms',
        terms,
      });
      return;
    }
    const { check } = await this.checkSendingGuards.execute({
      businessId: event.businessId,
      channelConnectionId,
    });
    if (check !== 'allowed') {
      this.logger.warn('channel message blocked', { ...fields, reason: check });
      return;
    }

    await this.sendMessageToAddress.execute({
      businessId: event.businessId,
      channelConnectionId,
      address: settings.address,
      text,
    });
    this.logger.log('channel message sent', fields);
  }
}
