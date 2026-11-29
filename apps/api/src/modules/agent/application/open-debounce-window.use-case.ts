import { Injectable, Logger } from '@nestjs/common';
import { DebounceWindowPort } from './debounce-window.port.js';

@Injectable()
export class OpenDebounceWindow {
  private readonly logger = new Logger(OpenDebounceWindow.name);

  constructor(private readonly window: DebounceWindowPort) {}

  async execute({ conversationId }: { conversationId: string }): Promise<void> {
    await this.window.open(conversationId);
    this.logger.debug('debounce window opened', { conversationId });
  }
}
