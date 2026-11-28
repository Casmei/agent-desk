export const MESSAGE_DELIVERY_QUEUE = 'message-delivery';
export const DELIVER_MESSAGE_JOB = 'deliver-message';

export interface MessageDeliveryJob {
  messageId: string;
}

export abstract class MessageDeliveryPort {
  abstract schedule(job: MessageDeliveryJob): Promise<void>;
}
