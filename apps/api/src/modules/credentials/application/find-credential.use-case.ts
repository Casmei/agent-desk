import { Injectable } from '@nestjs/common';
import type {
  Credential,
  CredentialType,
} from '../domain/credential.entity.js';
import { CredentialPort } from './credential.port.js';

export type { CredentialType };

/** What another module gets to reach the service: the secrets included. */
export type CredentialWithSecrets = Pick<
  Credential,
  'id' | 'type' | 'settings' | 'secrets'
>;

@Injectable()
export class FindCredential {
  constructor(private readonly credentials: CredentialPort) {}

  /** Returns null when the credential does not exist in the business or has another type. */
  async execute({
    businessId,
    credentialId,
    type,
  }: {
    businessId: string;
    credentialId: string;
    type: CredentialType;
  }): Promise<CredentialWithSecrets | null> {
    const credential = await this.credentials.findById(
      businessId,
      credentialId,
    );
    if (credential?.type !== type) return null;

    return {
      id: credential.id,
      type: credential.type,
      settings: credential.settings,
      secrets: credential.secrets,
    };
  }
}
