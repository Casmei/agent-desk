import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
} from 'class-validator';
import type { CredentialOutput } from '../application/credential.port.js';
import type { CredentialType } from '../domain/credential.entity.js';

class CredentialNameDto {
  @ApiProperty({ example: 'Evolution da loja', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;
}

export class EvolutionCredentialDto extends CredentialNameDto {
  // require_tld: false accepts hosts like localhost and the compose service
  // name; without require_protocol, any bare word would pass as a host.
  @ApiProperty({
    description: 'Endereço da Evolution, com http ou https.',
    example: 'http://evolution:8080',
  })
  @IsUrl({
    require_tld: false,
    require_protocol: true,
    protocols: ['http', 'https'],
  })
  baseUrl!: string;

  @ApiProperty({
    description:
      'Chave de API da Evolution. Guardada cifrada e nunca devolvida.',
    example: 'evo-api-key-123',
    writeOnly: true,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  apiKey!: string;
}

export class OpenRouterCredentialDto extends CredentialNameDto {
  @ApiProperty({
    description:
      'Chave de API do OpenRouter. Guardada cifrada e nunca devolvida.',
    example: 'sk-or-v1-...',
    writeOnly: true,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  apiKey!: string;
}

export class HttpHeaderCredentialDto extends CredentialNameDto {
  @ApiProperty({
    description: 'Nome do cabeçalho enviado nas chamadas.',
    example: 'x-api-key',
  })
  // The token characters RFC 9110 allows in a header name.
  @Matches(/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/)
  @MaxLength(100)
  headerName!: string;

  @ApiProperty({
    description:
      'Valor do cabeçalho. Guardado cifrado e nunca devolvido.',
    example: 'Bearer token-123',
    writeOnly: true,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2048)
  headerValue!: string;
}

export class CredentialResponseDto implements CredentialOutput {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['evolution', 'openrouter', 'http_header'] })
  type!: CredentialType;

  @ApiProperty()
  name!: string;

  @ApiProperty({
    description: 'Configuração da credencial, sem segredos.',
    example: { baseUrl: 'http://evolution:8080' },
  })
  settings!: Record<string, unknown>;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}
