export type MessageContent = { type: 'text'; text: string } | { type: 'audio' };

export type ContactDetails = {
  channel: 'whatsapp';
  profileName?: string;
  phone?: string;
};

export type UnsupportedReason =
  'newsletter' | 'unsupported_content' | 'unsupported_event';

export type ChannelInbound =
  | {
      kind: 'contact_message';
      externalId: string;
      contactAddress: string;
      contactAlternativeAddress: string | undefined;
      contactDetails: ContactDetails;
      content: MessageContent;
      sentAt: Date;
    }
  | {
      kind: 'own_message';
      externalId: string;
      contactAddress: string;
      contactAlternativeAddress: string | undefined;
      contactDetails: ContactDetails;
      content: MessageContent;
      sentAt: Date;
    }
  | { kind: 'group' }
  | { kind: 'call' }
  | { kind: 'status' }
  | { kind: 'unsupported'; reason: UnsupportedReason };

export type InboundDiscardReason =
  'group' | 'call' | 'status' | UnsupportedReason;

export function discardReasonOf(
  inbound: ChannelInbound,
): InboundDiscardReason | undefined {
  switch (inbound.kind) {
    case 'group':
    case 'call':
    case 'status':
      return inbound.kind;
    case 'unsupported':
      return inbound.reason;
    case 'contact_message':
    case 'own_message':
      return undefined;
  }
}
