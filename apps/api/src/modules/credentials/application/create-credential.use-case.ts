import { Injectable, Logger } from '@nestjs/common';
import { Credential, type NewCredential } from '../domain/credential.entity.js';
import {
  type CredentialOutput,
  CredentialPort,
  toCredentialOutput,
} from './credential.port.js';

@Injectable()
export class CreateCredential {
  private readonly logger = new Logger(CreateCredential.name);

  constructor(private readonly credentials: CredentialPort) {}

  async execute(input: NewCredential): Promise<CredentialOutput> {
    const credential = Credential.register(input);
    await this.credentials.save(credential);

    this.logger.log('credential created', {
      businessId: credential.businessId,
      credentialId: credential.id,
      type: credential.type,
    });
    return toCredentialOutput(credential);
  }
}
