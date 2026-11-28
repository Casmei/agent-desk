import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import {
  MESSAGE_DELIVERY_QUEUE,
  type MessageDeliveryJob,
} from '../../conversations/application/message-delivery.port.js';
import { RecordMessageDelivery } from '../../conversations/application/record-message-delivery.use-case.js';
import { DeliverMessage } from '../application/deliver-message.use-case.js';

@Processor(MESSAGE_DELIVERY_QUEUE)
export class MessageDeliveryConsumer extends WorkerHost {
  private readonly logger = new Logger(MessageDeliveryConsumer.name);

  constructor(
    private readonly deliverMessage: DeliverMessage,
    private readonly recordMessageDelivery: RecordMessageDelivery,
  ) {
    super();
  }

  async process(job: Job<MessageDeliveryJob>): Promise<void> {
    await this.deliverMessage.execute(job.data);
  }

  @OnWorkerEvent('failed')
  async onFailed(job: Job<MessageDeliveryJob> | undefined, error: Error) {
    if (!job || job.attemptsMade < (job.opts.attempts ?? 1)) return;

    await this.recordMessageDelivery.execute({
      messageId: job.data.messageId,
      outcome: { status: 'failed' },
    });
    this.logger.error('message delivery failed', {
      messageId: job.data.messageId,
      attempts: job.attemptsMade,
      reason: error.message,
    });
  }
}
