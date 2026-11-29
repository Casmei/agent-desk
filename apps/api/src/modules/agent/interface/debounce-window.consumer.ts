import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { CloseDebounceWindow } from '../application/close-debounce-window.use-case.js';
import {
  type CloseDebounceWindowJob,
  DEBOUNCE_WINDOW_QUEUE,
} from '../application/debounce-window.port.js';

@Processor(DEBOUNCE_WINDOW_QUEUE)
export class DebounceWindowConsumer extends WorkerHost {
  constructor(private readonly closeDebounceWindow: CloseDebounceWindow) {
    super();
  }

  async process(job: Job<CloseDebounceWindowJob>): Promise<void> {
    await this.closeDebounceWindow.execute(job.data);
  }
}
