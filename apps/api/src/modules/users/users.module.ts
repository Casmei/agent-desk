import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { normalizeEmail } from './domain/user.entity.js';
import { AccessTokenIssuer } from './application/access-token-issuer.port.js';
import { CreateUser } from './application/create-user.use-case.js';
import { GetUserProfile } from './application/get-user-profile.use-case.js';
import { LogIn } from './application/log-in.use-case.js';
import { PasswordHasher } from './application/password-hasher.port.js';
import { UserPort } from './application/user.port.js';
import { Argon2PasswordHasher } from './infrastructure/argon2.password-hasher.js';
import { JwtAccessTokenIssuer } from './infrastructure/jwt.access-token-issuer.js';
import { UserRepository } from './infrastructure/user.repository.js';
import { AuthController } from './interface/auth.controller.js';
import { BusinessUsersController } from './interface/business-users.controller.js';

@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [
        {
          // Counted per email and not per IP: the panel's nginx does not pass
          // the client IP on, so every login would share one counter.
          name: 'account',
          ttl: 60_000,
          limit: 5,
          getTracker: (request: { body?: { email?: unknown } }) =>
            typeof request.body?.email === 'string'
              ? normalizeEmail(request.body.email)
              : '',
        },
      ],
    }),
  ],
  controllers: [BusinessUsersController, AuthController],
  providers: [
    CreateUser,
    LogIn,
    GetUserProfile,
    { provide: UserPort, useClass: UserRepository },
    { provide: PasswordHasher, useClass: Argon2PasswordHasher },
    { provide: AccessTokenIssuer, useClass: JwtAccessTokenIssuer },
  ],
})
export class UsersModule {}
