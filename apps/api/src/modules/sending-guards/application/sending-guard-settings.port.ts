import type { SendingGuardSettings } from '../domain/sending-guard-settings.entity.js';

export abstract class SendingGuardSettingsPort {
  abstract findByChannelConnection(
    businessId: string,
    channelConnectionId: string,
  ): Promise<SendingGuardSettings | null>;
  /** Fails with ChannelConnectionNotFoundError when the connection does not exist in the business. */
  abstract save(settings: SendingGuardSettings): Promise<void>;
}
