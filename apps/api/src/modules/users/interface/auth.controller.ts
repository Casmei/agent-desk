import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { CookieOptions, Response } from 'express';
import { ACCESS_TOKEN_COOKIE } from '../../../shared/auth/auth.guard.js';
import { ACCESS_TOKEN_TTL_SECONDS } from '../../../shared/auth/auth.module.js';
import { CurrentUserId } from '../../../shared/auth/current-user-id.decorator.js';
import { Public } from '../../../shared/auth/public.decorator.js';
import { env } from '../../../shared/config/env.js';
import { GetUserProfile } from '../application/get-user-profile.use-case.js';
import { LogIn } from '../application/log-in.use-case.js';
import type { UserOutput } from '../application/user.port.js';
import { InvalidCredentialsError } from '../domain/invalid-credentials.error.js';
import { UserNotFoundError } from '../domain/user-not-found.error.js';
import { LogInDto, UserResponseDto } from './user.dto.js';

// Lax, with the panel on the same domain as /api, keeps another site from
// sending the cookie on a POST, so no CSRF token is needed.
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
};

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly logIn: LogIn,
    private readonly getUserProfile: GetUserProfile,
  ) {}

  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ account: { limit: 5, ttl: 60_000 } })
  @Post('login')
  @HttpCode(204)
  @ApiOperation({ summary: 'Entra com e-mail e senha e grava o cookie' })
  @ApiNoContentResponse({ description: 'Cookie access_token gravado.' })
  @ApiBadRequestResponse({ description: 'Corpo inválido.' })
  @ApiUnauthorizedResponse({ description: 'E-mail ou senha errados.' })
  @ApiTooManyRequestsResponse({
    description: 'Mais de 5 tentativas por minuto para o mesmo e-mail.',
  })
  async login(
    @Body() dto: LogInDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    try {
      const { accessToken } = await this.logIn.execute(dto);
      response.cookie(ACCESS_TOKEN_COOKIE, accessToken, {
        ...cookieOptions,
        ...(dto.remember && { maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000 }),
      });
    } catch (error) {
      if (error instanceof InvalidCredentialsError) {
        throw new UnauthorizedException(error.message);
      }
      throw error;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  @ApiOperation({ summary: 'Sai: apaga o cookie' })
  @ApiNoContentResponse({ description: 'Cookie apagado.' })
  logout(@Res({ passthrough: true }) response: Response): void {
    response.clearCookie(ACCESS_TOKEN_COOKIE, cookieOptions);
  }

  @Get('profile')
  @ApiSecurity('access-token')
  @ApiOperation({ summary: 'Mostra o usuário logado' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiUnauthorizedResponse({
    description: 'Sem o cookie ou com cookie inválido.',
  })
  async profile(@CurrentUserId() userId: string): Promise<UserOutput> {
    try {
      return await this.getUserProfile.execute({ userId });
    } catch (error) {
      if (error instanceof UserNotFoundError) throw new UnauthorizedException();
      throw error;
    }
  }
}
