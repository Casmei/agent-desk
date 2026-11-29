export class ConversationNeverHadAgentError extends Error {
  constructor(readonly conversationId: string) {
    super('Conversation never had an agent to hand it back to');
    this.name = 'ConversationNeverHadAgentError';
  }
}
