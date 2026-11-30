import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { ApiSecurity, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { OWN_AUTH_KEY } from '../auth/own-auth.js';
import { env } from '../config/env.js';
import { AdminTokenGuard } from './admin-token.guard.js';

/** Operator routes: the admin token, in place of a logged-in user. */
export const AdminTokenAuth = () =>
  applyDecorators(
    SetMetadata(OWN_AUTH_KEY, true),
    UseGuards(new AdminTokenGuard(env.ADMIN_TOKEN)),
    ApiSecurity('admin-token'),
    ApiUnauthorizedResponse({
      description: 'Sem o x-admin-token ou com valor errado.',
    }),
  );
