export class AgentNotFoundError extends Error {
  constructor(readonly agentId: string) {
    super('Agent not found');
    this.name = 'AgentNotFoundError';
  }
}
