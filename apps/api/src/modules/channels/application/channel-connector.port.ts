import type { ChannelConnection } from '../domain/channel-connection.entity.js';
import type { ChannelConnectionStatus } from '../domain/channel-connection-status.js';
import type { ChannelInbound } from '../domain/channel-inbound.js';

export abstract class ChannelConnector {
  abstract normalizeInbound(payload: unknown): ChannelInbound;
  /** Throws ChannelProviderUnavailableError when the provider does not answer. */
  abstract statusOf(
    connection: ChannelConnection,
  ): Promise<ChannelConnectionStatus>;
  /** Throws ChannelProviderUnavailableError when the provider does not take the message. */
  abstract sendText(
    connection: ChannelConnection,
    message: { address: string; text: string },
  ): Promise<{ externalId: string }>;
  /** Optional capability (REQ-CH-07): shows "typing…" to the contact for a while. */
  showTyping?(
    connection: ChannelConnection,
    presence: { address: string; durationMs: number },
  ): Promise<void>;
}
