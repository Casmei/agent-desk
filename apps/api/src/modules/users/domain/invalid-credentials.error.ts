/** Same error for an unknown email and a wrong password, so the answer does not tell which emails exist. */
export class InvalidCredentialsError extends Error {
  constructor() {
    super('Invalid email or password');
    this.name = 'InvalidCredentialsError';
  }
}
