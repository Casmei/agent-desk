import type { Message } from '../domain/message.entity.js';

export abstract class MessagePort {
  /** Does nothing when the connection already has a message with the same external id. */
  abstract addIfAbsent(message: Message): Promise<void>;
}
