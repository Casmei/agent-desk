export class ToolNameTakenError extends Error {
  constructor(readonly toolName: string) {
    super('A tool with this name already exists');
    this.name = 'ToolNameTakenError';
  }
}
