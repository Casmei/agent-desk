import { Injectable } from '@nestjs/common';
import {
  type CredentialOutput,
  CredentialPort,
  toCredentialOutput,
} from './credential.port.js';

@Injectable()
export class ListCredentials {
  constructor(private readonly credentials: CredentialPort) {}

  async execute(): Promise<CredentialOutput[]> {
    const credentials = await this.credentials.list();
    return credentials.map(toCredentialOutput);
  }
}
