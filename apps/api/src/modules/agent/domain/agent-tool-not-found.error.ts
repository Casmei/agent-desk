export class AgentToolNotFoundError extends Error {
  constructor(readonly toolId: string) {
    super('Tool not found');
    this.name = 'AgentToolNotFoundError';
  }
}
