import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';
import { PasswordHasher } from '../application/password-hasher.port.js';

@Injectable()
export class Argon2PasswordHasher implements PasswordHasher {
  private dummyHash: Promise<string> | undefined;

  hash(password: string): Promise<string> {
    return argon2.hash(password);
  }

  async verify(hash: string | null, password: string): Promise<boolean> {
    if (hash) return argon2.verify(hash, password);

    this.dummyHash ??= argon2.hash('agent-desk-unknown-user');
    await argon2.verify(await this.dummyHash, password);
    return false;
  }
}
