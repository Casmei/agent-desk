export class ToolNotFoundError extends Error {
  constructor(readonly toolId: string) {
    super('Tool not found');
    this.name = 'ToolNotFoundError';
  }
}
