import { Injectable, Logger } from '@nestjs/common';
import type {
  CredentialContent,
  CredentialType,
} from '../domain/credential.entity.js';
import { CredentialNotFoundError } from '../domain/credential-not-found.error.js';
import {
  type CredentialOutput,
  CredentialPort,
  toCredentialOutput,
} from './credential.port.js';

export interface ReplaceCredentialInput extends CredentialContent {
  businessId: string;
  credentialId: string;
  type: CredentialType;
}

@Injectable()
export class ReplaceCredential {
  private readonly logger = new Logger(ReplaceCredential.name);

  constructor(private readonly credentials: CredentialPort) {}

  async execute({
    businessId,
    credentialId,
    type,
    ...content
  }: ReplaceCredentialInput): Promise<CredentialOutput> {
    const credential = await this.credentials.findById(
      businessId,
      credentialId,
    );
    // Each type has its own route and body, so another type is not this credential.
    if (credential?.type !== type) {
      throw new CredentialNotFoundError(credentialId);
    }

    const replaced = credential.replace(content);
    await this.credentials.save(replaced);

    this.logger.log('credential replaced', { businessId, credentialId, type });
    return toCredentialOutput(replaced);
  }
}
