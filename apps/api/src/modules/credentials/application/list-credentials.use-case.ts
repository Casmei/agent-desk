import { Injectable } from '@nestjs/common';
import {
  type CredentialOutput,
  CredentialPort,
  toCredentialOutput,
} from './credential.port.js';

@Injectable()
export class ListCredentials {
  constructor(private readonly credentials: CredentialPort) {}

  async execute({
    businessId,
  }: {
    businessId: string;
  }): Promise<CredentialOutput[]> {
    const credentials = await this.credentials.list(businessId);
    return credentials.map(toCredentialOutput);
  }
}
