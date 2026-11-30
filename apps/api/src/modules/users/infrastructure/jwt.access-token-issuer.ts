import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AccessTokenPayload } from '../../../shared/auth/auth.guard.js';
import { AccessTokenIssuer } from '../application/access-token-issuer.port.js';

@Injectable()
export class JwtAccessTokenIssuer implements AccessTokenIssuer {
  constructor(private readonly jwtService: JwtService) {}

  issue({ userId, businessId }: { userId: string; businessId: string }) {
    const payload: AccessTokenPayload = { sub: userId, businessId };
    return this.jwtService.signAsync(payload);
  }
}
