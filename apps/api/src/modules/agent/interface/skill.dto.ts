import { ApiProperty, PartialType } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import type { SkillOutput } from '../application/skill.port.js';

export class CreateSkillDto {
  @ApiProperty({ example: 'Política de trocas', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty({
    example: 'Trocas em até 7 dias com nota fiscal.',
    maxLength: 20000,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20000)
  instructions!: string;
}

export class UpdateSkillDto extends PartialType(CreateSkillDto) {}

export class SkillResponseDto implements SkillOutput {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  instructions!: string;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}
