export const MESSAGE_DELIVERY_QUEUE = 'message-delivery';
export const DELIVER_MESSAGE_JOB = 'deliver-message';
export const SHOW_TYPING_JOB = 'show-typing';

export interface MessageDeliveryJob {
  businessId: string;
  messageId: string;
}

export interface ShowTypingJob {
  businessId: string;
  channelConnectionId: string;
  contactAddress: string;
  durationMs: number;
}

export abstract class MessageDeliveryPort {
  abstract schedule(job: MessageDeliveryJob): Promise<void>;
  /** Asks the channel to show "typing…" to the contact; a lost one is harmless, so it is never retried. */
  abstract showTyping(job: ShowTypingJob): Promise<void>;
}
