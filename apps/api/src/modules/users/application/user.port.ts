import type { User } from '../domain/user.entity.js';

export abstract class UserPort {
  /** Fails with UserEmailTakenError or, when the business does not exist, BusinessNotFoundError. */
  abstract save(user: User): Promise<void>;
  abstract findById(userId: string): Promise<User | null>;
  abstract findByEmail(email: string): Promise<User | null>;
}

/** What the API shows of a user: never the password hash. */
export type UserOutput = Pick<User, 'id' | 'businessId' | 'name' | 'email'>;

export function toUserOutput(user: User): UserOutput {
  return {
    id: user.id,
    businessId: user.businessId,
    name: user.name,
    email: user.email,
  };
}
