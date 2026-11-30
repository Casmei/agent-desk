import { type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { describe, expect, it } from 'vitest';
import { AuthGuard, type AuthenticatedRequest } from './auth.guard.js';
import { Public } from './public.decorator.js';

const jwtService = new JwtService({
  secret: 'test-jwt-secret-with-at-least-32-characters',
});
const guard = new AuthGuard(new Reflector(), jwtService);

function contextFor(
  request: Partial<AuthenticatedRequest>,
  handler: () => void = () => {},
): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => handler,
    getClass: () => class {},
  } as unknown as ExecutionContext;
}

describe('AuthGuard', () => {
  it('rejects a request without the access token cookie', async () => {
    await expect(
      guard.canActivate(contextFor({ cookies: {} })),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects an access token signed with another secret', async () => {
    const forged = await new JwtService({
      secret: 'another-secret-with-at-least-32-characters',
    }).signAsync({ sub: 'user-1', businessId: 'business-1' });

    await expect(
      guard.canActivate(contextFor({ cookies: { access_token: forged } })),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('puts the user and the business of a valid access token on the request', async () => {
    const accessToken = await jwtService.signAsync({
      sub: 'user-1',
      businessId: 'business-1',
    });
    const request: Partial<AuthenticatedRequest> = {
      cookies: { access_token: accessToken },
    };

    expect(await guard.canActivate(contextFor(request))).toBe(true);
    expect(request.user).toEqual({
      userId: 'user-1',
      businessId: 'business-1',
    });
  });

  it('lets a public route through without the cookie', async () => {
    class Routes {
      @Public()
      open() {}
    }

    const open = Object.getOwnPropertyDescriptor(Routes.prototype, 'open')
      ?.value as () => void;

    expect(await guard.canActivate(contextFor({ cookies: {} }, open))).toBe(
      true,
    );
  });
});
