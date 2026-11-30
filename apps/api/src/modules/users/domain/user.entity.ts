import { randomUUIDv7 } from 'node:crypto';

export interface UserProps {
  id: string;
  businessId: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

export type NewUser = Pick<
  UserProps,
  'businessId' | 'name' | 'email' | 'passwordHash'
>;

export class User {
  readonly id: string;
  readonly businessId: string;
  readonly name: string;
  readonly email: string;
  readonly passwordHash: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: UserProps) {
    this.id = props.id;
    this.businessId = props.businessId;
    this.name = props.name;
    this.email = props.email;
    this.passwordHash = props.passwordHash;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static register(input: NewUser): User {
    const now = new Date();
    return new User({
      ...input,
      id: randomUUIDv7(),
      email: normalizeEmail(input.email),
      createdAt: now,
      updatedAt: now,
    });
  }
}

/** The same address typed with other capitals or spaces is the same login. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
