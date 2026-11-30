export class InvalidAgentReplyError extends Error {
  constructor() {
    super('The model reply is not in the structured format');
    this.name = 'InvalidAgentReplyError';
  }
}
