import type { Credential } from '../domain/credential.entity.js';

export abstract class CredentialPort {
  abstract list(businessId: string): Promise<Credential[]>;
  abstract findById(businessId: string, id: string): Promise<Credential | null>;
  abstract save(credential: Credential): Promise<void>;
  /** Fails with CredentialInUseError when a connection, an agent or a tool points to it. */
  abstract remove(businessId: string, id: string): Promise<void>;
}

/** What the API shows of a credential: never the secrets. */
export type CredentialOutput = Pick<
  Credential,
  'id' | 'type' | 'name' | 'settings' | 'createdAt' | 'updatedAt'
>;

export function toCredentialOutput(credential: Credential): CredentialOutput {
  return {
    id: credential.id,
    type: credential.type,
    name: credential.name,
    settings: credential.settings,
    createdAt: credential.createdAt,
    updatedAt: credential.updatedAt,
  };
}
