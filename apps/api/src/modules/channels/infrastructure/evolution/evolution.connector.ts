import { Injectable } from '@nestjs/common';
import { ChannelConnector } from '../../application/channel-connector.port.js';
import type {
  ChannelInbound,
  MessageContent,
  UnsupportedReason,
} from '../../domain/channel-inbound.js';
import type { ContactDetails } from '../../domain/contact-details.js';

interface EvolutionWebhook {
  event: string;
  data: EvolutionMessage;
}

interface EvolutionMessage {
  key: {
    remoteJid: string;
    remoteJidAlt?: string;
    fromMe: boolean;
    id: string;
  };
  pushName?: string;
  message?: {
    conversation?: string;
    extendedTextMessage?: { text: string };
    audioMessage?: object;
  };
  messageTimestamp: number;
}

const CALL_EVENTS = ['call', 'CALL'];
const NEW_MESSAGE_EVENTS = ['messages.upsert', 'MESSAGES_UPSERT'];
const LID_SUFFIX = '@lid';
const PHONE_SUFFIX = '@s.whatsapp.net';

@Injectable()
export class EvolutionConnector implements ChannelConnector {
  normalizeInbound(payload: unknown): ChannelInbound {
    const webhook = payload as EvolutionWebhook;

    if (CALL_EVENTS.includes(webhook.event)) return { kind: 'call' };
    if (!NEW_MESSAGE_EVENTS.includes(webhook.event)) {
      return unsupported('unsupported_event');
    }
    return this.normalizeMessage(webhook.data);
  }

  private normalizeMessage(message: EvolutionMessage): ChannelInbound {
    const chat = message.key.remoteJid;

    if (chat.endsWith('@g.us')) return { kind: 'group' };
    if (chat.endsWith('@broadcast')) return { kind: 'status' };
    if (chat.endsWith('@newsletter')) return unsupported('newsletter');

    const content = contentOf(message);
    if (!content) return unsupported('unsupported_content');

    const sentAt = new Date(message.messageTimestamp * 1000);
    const addresses = [message.key.remoteJid, message.key.remoteJidAlt];
    const lid = addresses.find((address) => address?.endsWith(LID_SUFFIX));
    const phoneAddress = addresses.find((address) =>
      address?.endsWith(PHONE_SUFFIX),
    );
    const contact = {
      contactAddress: lid ?? chat,
      contactAlternativeAddress: lid ? phoneAddress : undefined,
    };

    if (message.key.fromMe) {
      return {
        kind: 'own_message',
        externalId: message.key.id,
        ...contact,
        // On a message sent by the business number, pushName is the business name.
        contactDetails: contactDetailsOf({ phoneAddress }),
        content,
        sentAt,
      };
    }

    return {
      kind: 'contact_message',
      externalId: message.key.id,
      ...contact,
      contactDetails: contactDetailsOf({
        phoneAddress,
        profileName: message.pushName,
      }),
      content,
      sentAt,
    };
  }
}

function contactDetailsOf({
  phoneAddress,
  profileName,
}: {
  phoneAddress: string | undefined;
  profileName?: string | undefined;
}): ContactDetails {
  return {
    channel: 'whatsapp',
    ...(profileName && { profileName }),
    ...(phoneAddress && {
      phone: `+${phoneAddress.slice(0, -PHONE_SUFFIX.length)}`,
    }),
  };
}

function contentOf({ message }: EvolutionMessage): MessageContent | undefined {
  const text = message?.conversation ?? message?.extendedTextMessage?.text;
  if (text !== undefined) return { type: 'text', text };
  if (message?.audioMessage) return { type: 'audio' };
  return undefined;
}

function unsupported(reason: UnsupportedReason): ChannelInbound {
  return { kind: 'unsupported', reason };
}
