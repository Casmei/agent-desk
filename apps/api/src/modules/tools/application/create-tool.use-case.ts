import { Injectable, Logger } from '@nestjs/common';
import { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import { type NewTool, Tool } from '../domain/tool.entity.js';
import { ToolCredentialNotFoundError } from '../domain/tool-credential-not-found.error.js';
import { type ToolOutput, ToolPort, toToolOutput } from './tool.port.js';

@Injectable()
export class CreateTool {
  private readonly logger = new Logger(CreateTool.name);

  constructor(
    private readonly tools: ToolPort,
    private readonly findCredential: FindCredential,
  ) {}

  async execute(input: NewTool): Promise<ToolOutput> {
    const tool = Tool.create(input);
    if (tool.credentialId) await this.ensureHeaderCredential(tool.credentialId);

    await this.tools.save(tool);
    this.logger.log('tool created', { toolId: tool.id });
    return toToolOutput(tool);
  }

  private async ensureHeaderCredential(credentialId: string): Promise<void> {
    const credential = await this.findCredential.execute({
      credentialId,
      type: 'http_header',
    });
    if (!credential) throw new ToolCredentialNotFoundError(credentialId);
  }
}
