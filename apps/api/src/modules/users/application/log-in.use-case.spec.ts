import { describe, expect, it } from 'vitest';
import { InvalidCredentialsError } from '../domain/invalid-credentials.error.js';
import { User } from '../domain/user.entity.js';
import type { AccessTokenIssuer } from './access-token-issuer.port.js';
import { LogIn } from './log-in.use-case.js';
import type { PasswordHasher } from './password-hasher.port.js';
import type { UserPort } from './user.port.js';

const ana = User.register({
  businessId: 'business-1',
  name: 'Ana',
  email: 'ana@loja.com',
  passwordHash: 'hash-of:right-password',
});

function logInWith(found: User | null) {
  const users: UserPort = {
    save: async () => {},
    findById: async () => null,
    findByEmail: async () => found,
  };
  const hasher: PasswordHasher = {
    hash: async (password) => `hash-of:${password}`,
    verify: async (hash, password) => hash === `hash-of:${password}`,
  };
  const issuer: AccessTokenIssuer = {
    issue: async ({ userId, businessId }) => `token:${userId}:${businessId}`,
  };
  return new LogIn(users, hasher, issuer);
}

describe('LogIn', () => {
  it('issues an access token with the user and the business', async () => {
    const logIn = logInWith(ana);

    expect(
      await logIn.execute({
        email: 'ana@loja.com',
        password: 'right-password',
      }),
    ).toEqual({ accessToken: `token:${ana.id}:business-1` });
  });

  it('rejects a wrong password', async () => {
    const logIn = logInWith(ana);

    await expect(
      logIn.execute({ email: 'ana@loja.com', password: 'wrong-password' }),
    ).rejects.toThrow(InvalidCredentialsError);
  });

  it('rejects an unknown email', async () => {
    const logIn = logInWith(null);

    await expect(
      logIn.execute({ email: 'nobody@loja.com', password: 'right-password' }),
    ).rejects.toThrow(InvalidCredentialsError);
  });
});
