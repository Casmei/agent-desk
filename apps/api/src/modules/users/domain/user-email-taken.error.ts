export class UserEmailTakenError extends Error {
  constructor() {
    super('User email already taken');
    this.name = 'UserEmailTakenError';
  }
}
