import { Injectable } from '@nestjs/common';
import type { CredentialWithSecrets } from '../../../credentials/application/find-credential.use-case.js';
import { ChannelConnector } from '../../application/channel-connector.port.js';
import type { ChannelConnection } from '../../domain/channel-connection.entity.js';
import type { ChannelConnectionStatus } from '../../domain/channel-connection-status.js';
import { ChannelProviderUnavailableError } from '../../domain/channel-provider-unavailable.error.js';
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
  /** On a reply, stanzaId is the id of the replied message. */
  contextInfo?: { stanzaId?: string };
  messageTimestamp: number;
}

const CALL_EVENTS = ['call', 'CALL'];
const NEW_MESSAGE_EVENTS = ['messages.upsert', 'MESSAGES_UPSERT'];
const REQUEST_TIMEOUT_MS = 5000;
// Evolution downloads the image from its URL before it answers.
const MEDIA_REQUEST_TIMEOUT_MS = 30_000;
const STATUS_BY_STATE: Record<string, ChannelConnectionStatus> = {
  open: 'connected',
  connecting: 'connecting',
};
const LID_SUFFIX = '@lid';
const PHONE_SUFFIX = '@s.whatsapp.net';

@Injectable()
export class EvolutionConnector implements ChannelConnector {
  readonly credentialType = 'evolution';

  async statusOf(
    connection: ChannelConnection,
    credential: CredentialWithSecrets,
  ): Promise<ChannelConnectionStatus> {
    const { instanceName } = settingsOf(connection);
    const body = (await this.request(
      connection,
      credential,
      `/instance/connectionState/${instanceName}`,
    )) as { instance?: { state?: string } };
    return STATUS_BY_STATE[body.instance?.state ?? ''] ?? 'disconnected';
  }

  async sendText(
    connection: ChannelConnection,
    credential: CredentialWithSecrets,
    message: { address: string; text: string },
  ): Promise<{ externalId: string }> {
    const { instanceName } = settingsOf(connection);
    const body = (await this.request(
      connection,
      credential,
      `/message/sendText/${instanceName}`,
      { number: message.address, text: message.text },
    )) as { key: { id: string } };
    return { externalId: body.key.id };
  }

  async sendImage(
    connection: ChannelConnection,
    credential: CredentialWithSecrets,
    image: { address: string; url: string; caption: string },
  ): Promise<{ externalId: string }> {
    const { instanceName } = settingsOf(connection);
    const body = (await this.request(
      connection,
      credential,
      `/message/sendMedia/${instanceName}`,
      {
        number: image.address,
        mediatype: 'image',
        media: image.url,
        caption: image.caption,
      },
      MEDIA_REQUEST_TIMEOUT_MS,
    )) as { key: { id: string } };
    return { externalId: body.key.id };
  }

  async showTyping(
    connection: ChannelConnection,
    credential: CredentialWithSecrets,
    presence: { address: string; durationMs: number },
  ): Promise<void> {
    const { instanceName } = settingsOf(connection);
    // Evolution holds the answer while it shows typing, so the wait covers the whole delay.
    await this.request(
      connection,
      credential,
      `/chat/sendPresence/${instanceName}`,
      {
        number: presence.address,
        presence: 'composing',
        delay: presence.durationMs,
      },
      presence.durationMs + REQUEST_TIMEOUT_MS,
    );
  }

  private async request(
    connection: ChannelConnection,
    credential: CredentialWithSecrets,
    path: string,
    body?: object,
    timeoutMs = REQUEST_TIMEOUT_MS,
  ): Promise<unknown> {
    const { baseUrl } = credential.settings as { baseUrl: string };
    try {
      const response = await fetch(`${baseUrl}${path}`, {
        method: body ? 'POST' : 'GET',
        headers: {
          apikey: credential.secrets.apiKey ?? '',
          'content-type': 'application/json',
        },
        ...(body && { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok)
        throw new Error(`Evolution answered ${response.status}`);
      return await response.json();
    } catch (error) {
      throw new ChannelProviderUnavailableError(connection.id, error);
    }
  }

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
    const inReplyToExternalId = message.contextInfo?.stanzaId;
    const { contact, phoneAddress } = addressesOf(message);

    if (message.key.fromMe) {
      return {
        kind: 'own_message',
        externalId: message.key.id,
        ...contact,
        // On a message sent by the business number, pushName is the business name.
        contactDetails: contactDetailsOf({ phoneAddress }),
        content,
        inReplyToExternalId,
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
      inReplyToExternalId,
      sentAt,
    };
  }
}

function addressesOf(message: EvolutionMessage): {
  contact: Pick<
    Extract<ChannelInbound, { kind: 'contact_message' }>,
    'contactAddress' | 'contactAlternativeAddress'
  >;
  phoneAddress: string | undefined;
} {
  const chat = message.key.remoteJid;
  const addresses = [chat, message.key.remoteJidAlt];
  const lid = addresses.find((address) => address?.endsWith(LID_SUFFIX));
  const phoneAddress = addresses.find((address) =>
    address?.endsWith(PHONE_SUFFIX),
  );
  return {
    contact: {
      contactAddress: lid ?? chat,
      contactAlternativeAddress: lid ? phoneAddress : undefined,
    },
    phoneAddress,
  };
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

function settingsOf(connection: ChannelConnection): { instanceName: string } {
  return connection.connectorSettings as { instanceName: string };
}
