import { Injectable } from '@nestjs/common';
import { UserNotFoundError } from '../domain/user-not-found.error.js';
import { toUserOutput, type UserOutput, UserPort } from './user.port.js';

@Injectable()
export class GetUserProfile {
  constructor(private readonly users: UserPort) {}

  async execute({ userId }: { userId: string }): Promise<UserOutput> {
    const user = await this.users.findById(userId);
    if (!user) throw new UserNotFoundError(userId);
    return toUserOutput(user);
  }
}
