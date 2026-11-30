import { Injectable } from '@nestjs/common';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import { ContactPort } from './contact.port.js';
import { ConversationPort } from './conversation.port.js';

export interface ConversationContact {
  id: string;
  address: string;
  /** The profile name the contact shows in the channel, when known. */
  name: string | null;
  /** The phone number the channel gave, when known (a LID address hides it). */
  phone: string | null;
}

@Injectable()
export class GetConversationContact {
  constructor(
    private readonly conversations: ConversationPort,
    private readonly contacts: ContactPort,
  ) {}

  async execute({
    businessId,
    conversationId,
  }: {
    businessId: string;
    conversationId: string;
  }): Promise<ConversationContact> {
    const conversation = await this.conversations.findById(
      businessId,
      conversationId,
    );
    if (!conversation) throw new ConversationNotFoundError(conversationId);
    const contact = await this.contacts.findById(
      businessId,
      conversation.contactId,
    );
    if (!contact) throw new ConversationNotFoundError(conversationId);

    const { profileName, phone } = contact.channelDetails as {
      profileName?: string;
      phone?: string;
    };
    return {
      id: contact.id,
      address: contact.address,
      name: profileName ?? null,
      phone: phone ?? null,
    };
  }
}
