import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AdminTokenAuth } from '../../../shared/admin-token/admin-token-auth.decorator.js';
import { CreateBusiness } from '../application/create-business.use-case.js';
import { BusinessResponseDto, CreateBusinessDto } from './business.dto.js';

@ApiTags('operator')
@AdminTokenAuth()
@Controller('businesses')
export class BusinessesController {
  constructor(private readonly createBusiness: CreateBusiness) {}

  @Post()
  @ApiOperation({ summary: 'Cria um negócio (rota de operação)' })
  @ApiCreatedResponse({ type: BusinessResponseDto })
  @ApiBadRequestResponse({ description: 'Corpo inválido.' })
  create(@Body() dto: CreateBusinessDto): Promise<BusinessResponseDto> {
    return this.createBusiness.execute({ name: dto.name });
  }
}
