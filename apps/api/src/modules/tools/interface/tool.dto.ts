import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import type { ToolOutput } from '../application/tool.port.js';
import { TOOL_METHODS, type ToolMethod } from '../domain/tool.entity.js';

export class CreateToolDto {
  @ApiProperty({
    description:
      'Nome da ferramenta, como o modelo a vê: letras, números, _ e -, até 64 caracteres.',
    example: 'consultar_estoque',
  })
  // The function name pattern of the OpenAI tools format.
  @Matches(/^[a-zA-Z0-9_-]{1,64}$/)
  name!: string;

  @ApiProperty({
    description: 'O que a ferramenta faz e quando usá-la, para o modelo.',
    example: 'Consulta o estoque de um produto pelo SKU.',
    maxLength: 1024,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1024)
  description!: string;

  @ApiProperty({
    description: 'JSON Schema dos argumentos que o modelo preenche.',
    example: {
      type: 'object',
      properties: { sku: { type: 'string' } },
      required: ['sku'],
    },
  })
  @IsObject()
  parameters!: Record<string, unknown>;

  @ApiProperty({ enum: TOOL_METHODS, example: 'GET' })
  @IsIn(TOOL_METHODS)
  method!: ToolMethod;

  @ApiProperty({
    description:
      'URL da chamada, como URI Template (RFC 6570): os argumentos preenchem {sku} e {?cor}.',
    example: 'https://erp.loja.com/estoque/{sku}',
  })
  // @IsUrl refuses the braces of the template, so only the scheme is checked here.
  @Matches(/^https?:\/\/\S+$/)
  @MaxLength(2048)
  url!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Credencial de cabeçalho HTTP (tipo http_header) enviada nas chamadas.',
  })
  @IsOptional()
  @IsUUID()
  credentialId?: string;
}

export class UpdateToolDto extends PartialType(CreateToolDto) {}

export class ToolResponseDto implements ToolOutput {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty()
  parameters!: Record<string, unknown>;

  @ApiProperty({ enum: TOOL_METHODS })
  method!: ToolMethod;

  @ApiProperty()
  url!: string;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  credentialId!: string | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}
