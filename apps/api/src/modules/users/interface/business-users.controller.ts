import {
  Body,
  ConflictException,
  Controller,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AdminTokenAuth } from '../../../shared/admin-token/admin-token-auth.decorator.js';
import { CreateUser } from '../application/create-user.use-case.js';
import type { UserOutput } from '../application/user.port.js';
import { BusinessNotFoundError } from '../domain/business-not-found.error.js';
import { UserEmailTakenError } from '../domain/user-email-taken.error.js';
import { CreateUserDto, UserResponseDto } from './user.dto.js';

@ApiTags('operator')
@AdminTokenAuth()
@Controller('businesses/:businessId/users')
export class BusinessUsersController {
  constructor(private readonly createUser: CreateUser) {}

  @Post()
  @ApiOperation({ summary: 'Cria um usuário do negócio (rota de operação)' })
  @ApiCreatedResponse({ type: UserResponseDto })
  @ApiBadRequestResponse({ description: 'Corpo inválido.' })
  @ApiNotFoundResponse({ description: 'Negócio não encontrado.' })
  @ApiConflictResponse({ description: 'E-mail já usado por outro usuário.' })
  async create(
    @Param('businessId', ParseUUIDPipe) businessId: string,
    @Body() dto: CreateUserDto,
  ): Promise<UserOutput> {
    try {
      return await this.createUser.execute({
        businessId,
        name: dto.name,
        email: dto.email,
        password: dto.password,
      });
    } catch (error) {
      if (error instanceof BusinessNotFoundError) {
        throw new NotFoundException(error.message);
      }
      if (error instanceof UserEmailTakenError) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
  }
}
