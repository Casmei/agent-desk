import { Injectable, Logger } from '@nestjs/common';
import { GetConversationOwner } from '../../conversations/application/get-conversation-owner.use-case.js';

export type DebounceWindowClosed =
  { outcome: 'agent_run_due'; agentId: string } | { outcome: 'owner_is_human' };

@Injectable()
export class CloseDebounceWindow {
  private readonly logger = new Logger(CloseDebounceWindow.name);

  constructor(private readonly getConversationOwner: GetConversationOwner) {}

  async execute({
    conversationId,
  }: {
    conversationId: string;
  }): Promise<DebounceWindowClosed> {
    // The owner may have changed while the window was open (REQ-AG-04).
    const owner = await this.getConversationOwner.execute({ conversationId });
    const closed: DebounceWindowClosed =
      owner.type === 'agent'
        ? { outcome: 'agent_run_due', agentId: owner.agentId }
        : { outcome: 'owner_is_human' };

    this.logger.log('debounce window closed', {
      conversationId,
      outcome: closed.outcome,
    });
    return closed;
  }
}
