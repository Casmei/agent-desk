import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import type { UserOutput } from '../application/user.port.js';

export class CreateUserDto {
  @ApiProperty({ example: 'Ana', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty({ example: 'ana@loja.com', maxLength: 254 })
  @IsEmail()
  @MaxLength(254)
  email!: string;

  // The maximum keeps a huge password from tying up the hash.
  @ApiProperty({ minLength: 8, maxLength: 128, writeOnly: true })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string;
}

export class LogInDto {
  @ApiProperty({ example: 'ana@loja.com' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(254)
  email!: string;

  // No minimum: the login only compares, the rule is applied when the password is set.
  @ApiProperty({ writeOnly: true })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password!: string;

  @ApiProperty({
    description:
      'Manter conectado neste navegador: o cookie dura 7 dias. Sem isso, ele some quando o navegador fecha.',
  })
  @IsBoolean()
  remember!: boolean;
}

export class UserResponseDto implements UserOutput {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  businessId!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  email!: string;
}
