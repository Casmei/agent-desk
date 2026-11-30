export class UserNotFoundError extends Error {
  constructor(readonly userId: string) {
    super('User not found');
    this.name = 'UserNotFoundError';
  }
}
