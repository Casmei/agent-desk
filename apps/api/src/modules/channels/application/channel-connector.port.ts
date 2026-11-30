import type {
  CredentialType,
  CredentialWithSecrets,
} from '../../credentials/application/find-credential.use-case.js';
import type { ChannelConnection } from '../domain/channel-connection.entity.js';
import type { ChannelConnectionStatus } from '../domain/channel-connection-status.js';
import type { ChannelInbound } from '../domain/channel-inbound.js';

export abstract class ChannelConnector {
  /** The credential type the connector reaches its provider with. */
  abstract readonly credentialType: CredentialType;
  abstract normalizeInbound(payload: unknown): ChannelInbound;
  /** Throws ChannelProviderUnavailableError when the provider does not answer. */
  abstract statusOf(
    connection: ChannelConnection,
    credential: CredentialWithSecrets,
  ): Promise<ChannelConnectionStatus>;
  /** Throws ChannelProviderUnavailableError when the provider does not take the message. */
  abstract sendText(
    connection: ChannelConnection,
    credential: CredentialWithSecrets,
    message: { address: string; text: string },
  ): Promise<{ externalId: string }>;
  /** Throws ChannelProviderUnavailableError when the provider does not take the message. */
  abstract sendImage(
    connection: ChannelConnection,
    credential: CredentialWithSecrets,
    image: { address: string; url: string; caption: string },
  ): Promise<{ externalId: string }>;
  /** Optional capability (REQ-CH-07): shows "typing…" to the contact for a while. */
  showTyping?(
    connection: ChannelConnection,
    credential: CredentialWithSecrets,
    presence: { address: string; durationMs: number },
  ): Promise<void>;
}
