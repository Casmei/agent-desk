export class BusinessNotFoundError extends Error {
  constructor(readonly businessId: string) {
    super('Business not found');
    this.name = 'BusinessNotFoundError';
  }
}
