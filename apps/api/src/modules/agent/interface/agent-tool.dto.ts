import { ApiProperty } from '@nestjs/swagger';
import type { ToolOutput } from '../../tools/application/tool.port.js';

// The tool as the agent lists it; the tools module owns its own response DTO.
export class AgentToolResponseDto implements ToolOutput {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty()
  parameters!: Record<string, unknown>;

  @ApiProperty({ enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] })
  method!: ToolOutput['method'];

  @ApiProperty()
  url!: string;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  credentialId!: string | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}
