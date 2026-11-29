export class CredentialInUseError extends Error {
  constructor(readonly credentialId: string) {
    super('Credential is in use');
    this.name = 'CredentialInUseError';
  }
}
