export class AgentAlreadyExistsError extends Error {
  constructor() {
    super('An agent already exists');
    this.name = 'AgentAlreadyExistsError';
  }
}
