import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { OWN_AUTH_KEY } from './own-auth.js';
import { IS_PUBLIC_KEY } from './public.decorator.js';

export const ACCESS_TOKEN_COOKIE = 'access_token';

export interface AccessTokenPayload {
  sub: string;
  businessId: string;
}

export interface AuthenticatedUser {
  userId: string;
  businessId: string;
}

export type AuthenticatedRequest = Request & { user?: AuthenticatedUser };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const isPublic = this.reflector.getAllAndOverride<boolean>(
      IS_PUBLIC_KEY,
      targets,
    );
    const hasOwnAuth = this.reflector.getAllAndOverride<boolean>(
      OWN_AUTH_KEY,
      targets,
    );
    if (isPublic || hasOwnAuth) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token: unknown = request.cookies?.[ACCESS_TOKEN_COOKIE];
    if (typeof token !== 'string') throw new UnauthorizedException();

    try {
      const payload =
        await this.jwtService.verifyAsync<AccessTokenPayload>(token);
      request.user = { userId: payload.sub, businessId: payload.businessId };
    } catch {
      throw new UnauthorizedException();
    }
    return true;
  }
}
