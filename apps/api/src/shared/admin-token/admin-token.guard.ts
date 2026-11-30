import { timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import {
  type CanActivate,
  type ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';

export class AdminTokenGuard implements CanActivate {
  private readonly expected: Buffer;

  constructor(adminToken: string) {
    this.expected = Buffer.from(adminToken);
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<IncomingMessage>();
    const header = request.headers['x-admin-token'];
    const received = Buffer.from(typeof header === 'string' ? header : '');
    // timingSafeEqual throws on buffers of different lengths.
    if (
      received.length !== this.expected.length ||
      !timingSafeEqual(received, this.expected)
    ) {
      throw new UnauthorizedException();
    }
    return true;
  }
}
