import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { CloseDebounceWindow } from '../application/close-debounce-window.use-case.js';
import {
  type CloseDebounceWindowJob,
  DEBOUNCE_WINDOW_QUEUE,
} from '../application/debounce-window.port.js';

@Processor(DEBOUNCE_WINDOW_QUEUE)
export class DebounceWindowConsumer extends WorkerHost {
  private readonly logger = new Logger(DebounceWindowConsumer.name);

  constructor(private readonly closeDebounceWindow: CloseDebounceWindow) {
    super();
  }

  async process(job: Job<CloseDebounceWindowJob>): Promise<void> {
    await this.closeDebounceWindow.execute(job.data);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<CloseDebounceWindowJob> | undefined, error: Error) {
    this.logger.error('debounce window failed', {
      businessId: job?.data.businessId,
      conversationId: job?.data.conversationId,
      reason: error.message,
    });
  }
}
