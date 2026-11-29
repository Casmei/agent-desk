import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import type { LlmProviderKeyOutput } from '../application/llm-provider-key.port.js';

export class SaveLlmProviderKeyDto {
  @ApiProperty({ example: 'sk-or-v1-...', writeOnly: true })
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  apiKey!: string;
}

export class LlmProviderKeyResponseDto implements LlmProviderKeyOutput {
  @ApiProperty({ example: 'openrouter' })
  provider!: string;

  @ApiProperty()
  updatedAt!: Date;
}
