import { Injectable, Logger } from '@nestjs/common';
import { InvalidCredentialsError } from '../domain/invalid-credentials.error.js';
import { normalizeEmail } from '../domain/user.entity.js';
import { AccessTokenIssuer } from './access-token-issuer.port.js';
import { PasswordHasher } from './password-hasher.port.js';
import { UserPort } from './user.port.js';

@Injectable()
export class LogIn {
  private readonly logger = new Logger(LogIn.name);

  constructor(
    private readonly users: UserPort,
    private readonly hasher: PasswordHasher,
    private readonly issuer: AccessTokenIssuer,
  ) {}

  async execute({
    email,
    password,
  }: {
    email: string;
    password: string;
  }): Promise<{ accessToken: string }> {
    const user = await this.users.findByEmail(normalizeEmail(email));
    const valid = await this.hasher.verify(
      user?.passwordHash ?? null,
      password,
    );
    if (!user || !valid) throw new InvalidCredentialsError();

    this.logger.log('user logged in', {
      userId: user.id,
      businessId: user.businessId,
    });
    return {
      accessToken: await this.issuer.issue({
        userId: user.id,
        businessId: user.businessId,
      }),
    };
  }
}
