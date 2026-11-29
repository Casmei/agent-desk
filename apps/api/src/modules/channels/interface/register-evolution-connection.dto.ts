import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class RegisterEvolutionConnectionDto {
  @ApiProperty({
    description:
      'Credencial da Evolution (tipo evolution), com a URL e a chave de API.',
    format: 'uuid',
  })
  @IsUUID()
  credentialId!: string;

  @ApiProperty({
    description: 'Nome da instância na Evolution.',
    example: 'store',
  })
  @IsString()
  @IsNotEmpty()
  instanceName!: string;
}
