import { Injectable, Logger } from '@nestjs/common';
import { CredentialNotFoundError } from '../domain/credential-not-found.error.js';
import { CredentialPort } from './credential.port.js';

@Injectable()
export class RemoveCredential {
  private readonly logger = new Logger(RemoveCredential.name);

  constructor(private readonly credentials: CredentialPort) {}

  async execute({
    businessId,
    credentialId,
  }: {
    businessId: string;
    credentialId: string;
  }): Promise<void> {
    const credential = await this.credentials.findById(
      businessId,
      credentialId,
    );
    if (!credential) throw new CredentialNotFoundError(credentialId);

    await this.credentials.remove(businessId, credentialId);
    this.logger.log('credential removed', { businessId, credentialId });
  }
}
