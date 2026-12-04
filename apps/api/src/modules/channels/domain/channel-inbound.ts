import type { ContactDetails } from './contact-details.js';

export type MessageContent = { type: 'text'; text: string } | { type: 'audio' };

export type UnsupportedReason =
  'newsletter' | 'unsupported_content' | 'unsupported_event';

type InboundMessage = {
  externalId: string;
  contactAddress: string;
  contactAlternativeAddress: string | undefined;
  contactDetails: ContactDetails;
  content: MessageContent;
  /** The external id of the earlier message this one replies to, if any. */
  inReplyToExternalId?: string | undefined;
  sentAt: Date;
};

export type ChannelInbound =
  | ({ kind: 'contact_message' } & InboundMessage)
  | ({ kind: 'own_message' } & InboundMessage)
  | { kind: 'group' }
  | { kind: 'call' }
  | { kind: 'status' }
  | { kind: 'unsupported'; reason: UnsupportedReason };
