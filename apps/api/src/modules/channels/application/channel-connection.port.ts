import type { ChannelConnection } from '../domain/channel-connection.entity.js';

export abstract class ChannelConnectionPort {
  abstract save(connection: ChannelConnection): Promise<void>;
  abstract list(businessId: string): Promise<ChannelConnection[]>;
  abstract findById(
    businessId: string,
    id: string,
  ): Promise<ChannelConnection | null>;
  /** The only lookup without the business: the webhook finds it from the connection. */
  abstract findForWebhook(id: string): Promise<ChannelConnection | null>;
}
