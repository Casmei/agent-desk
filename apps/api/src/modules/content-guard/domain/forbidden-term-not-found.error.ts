export class ForbiddenTermNotFoundError extends Error {
  constructor(readonly forbiddenTermId: string) {
    super('Forbidden term not found');
    this.name = 'ForbiddenTermNotFoundError';
  }
}
