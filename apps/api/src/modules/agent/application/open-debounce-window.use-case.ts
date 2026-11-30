import { Injectable, Logger } from '@nestjs/common';
import {
  type CloseDebounceWindowJob,
  DebounceWindowPort,
} from './debounce-window.port.js';

@Injectable()
export class OpenDebounceWindow {
  private readonly logger = new Logger(OpenDebounceWindow.name);

  constructor(private readonly window: DebounceWindowPort) {}

  async execute(window: CloseDebounceWindowJob): Promise<void> {
    await this.window.open(window);
    this.logger.debug('debounce window opened', window);
  }
}
