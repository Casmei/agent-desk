import { Injectable, Logger } from '@nestjs/common';
import { User } from '../domain/user.entity.js';
import { PasswordHasher } from './password-hasher.port.js';
import { toUserOutput, type UserOutput, UserPort } from './user.port.js';

export interface CreateUserInput {
  businessId: string;
  name: string;
  email: string;
  password: string;
}

@Injectable()
export class CreateUser {
  private readonly logger = new Logger(CreateUser.name);

  constructor(
    private readonly users: UserPort,
    private readonly hasher: PasswordHasher,
  ) {}

  async execute({ password, ...input }: CreateUserInput): Promise<UserOutput> {
    const user = User.register({
      ...input,
      passwordHash: await this.hasher.hash(password),
    });
    await this.users.save(user);

    this.logger.log('user created', {
      userId: user.id,
      businessId: user.businessId,
    });
    return toUserOutput(user);
  }
}
