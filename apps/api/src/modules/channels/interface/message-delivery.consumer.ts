import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import {
  MESSAGE_DELIVERY_QUEUE,
  type MessageDeliveryJob,
  SHOW_TYPING_JOB,
  type ShowTypingJob,
} from '../../conversations/application/message-delivery.port.js';
import { RecordMessageDelivery } from '../../conversations/application/record-message-delivery.use-case.js';
import { DeliverMessage } from '../application/deliver-message.use-case.js';
import { ShowTypingInChannel } from '../application/show-typing.use-case.js';

@Processor(MESSAGE_DELIVERY_QUEUE)
export class MessageDeliveryConsumer extends WorkerHost {
  private readonly logger = new Logger(MessageDeliveryConsumer.name);

  constructor(
    private readonly deliverMessage: DeliverMessage,
    private readonly recordMessageDelivery: RecordMessageDelivery,
    private readonly showTypingInChannel: ShowTypingInChannel,
  ) {
    super();
  }

  async process(job: Job<MessageDeliveryJob | ShowTypingJob>): Promise<void> {
    if (job.name === SHOW_TYPING_JOB) {
      await this.showTypingInChannel.execute(job.data as ShowTypingJob);
      return;
    }
    await this.deliverMessage.execute(job.data as MessageDeliveryJob);
  }

  @OnWorkerEvent('failed')
  async onFailed(job: Job<MessageDeliveryJob> | undefined, error: Error) {
    if (job?.name === SHOW_TYPING_JOB) {
      this.logger.warn('typing not shown', { reason: error.message });
      return;
    }
    if (!job || job.attemptsMade < (job.opts.attempts ?? 1)) return;

    await this.recordMessageDelivery.execute({
      businessId: job.data.businessId,
      messageId: job.data.messageId,
      outcome: { status: 'failed' },
    });
    this.logger.error('message delivery failed', {
      businessId: job.data.businessId,
      messageId: job.data.messageId,
      attempts: job.attemptsMade,
      reason: error.message,
    });
  }
}
