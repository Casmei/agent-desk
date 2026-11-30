import { describe, expect, it } from 'vitest';
import type { User } from '../domain/user.entity.js';
import { CreateUser } from './create-user.use-case.js';
import type { PasswordHasher } from './password-hasher.port.js';
import type { UserPort } from './user.port.js';

function createUserSaving(saved: User[]) {
  const users: UserPort = {
    save: async (user) => {
      saved.push(user);
    },
    findById: async () => null,
    findByEmail: async () => null,
  };
  const hasher: PasswordHasher = {
    hash: async (password) => `hash-of:${password}`,
    verify: async () => false,
  };
  return new CreateUser(users, hasher);
}

describe('CreateUser', () => {
  it('keeps only the hash of the password', async () => {
    const saved: User[] = [];

    await createUserSaving(saved).execute({
      businessId: 'business-1',
      name: 'Ana',
      email: 'ana@loja.com',
      password: 'a-long-password',
    });

    expect(saved[0]?.passwordHash).toBe('hash-of:a-long-password');
  });

  it('stores the email trimmed and in lowercase', async () => {
    const saved: User[] = [];

    const user = await createUserSaving(saved).execute({
      businessId: 'business-1',
      name: 'Ana',
      email: '  Ana@Loja.COM ',
      password: 'a-long-password',
    });

    expect(user.email).toBe('ana@loja.com');
  });
});
