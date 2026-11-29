import { Injectable } from '@nestjs/common';
import { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import type { ToolChanges } from '../domain/tool.entity.js';
import { ToolCredentialNotFoundError } from '../domain/tool-credential-not-found.error.js';
import { ToolNotFoundError } from '../domain/tool-not-found.error.js';
import { type ToolOutput, ToolPort, toToolOutput } from './tool.port.js';

export interface UpdateToolInput extends ToolChanges {
  toolId: string;
}

@Injectable()
export class UpdateTool {
  constructor(
    private readonly tools: ToolPort,
    private readonly findCredential: FindCredential,
  ) {}

  async execute({ toolId, ...changes }: UpdateToolInput): Promise<ToolOutput> {
    const tool = await this.tools.findById(toolId);
    if (!tool) throw new ToolNotFoundError(toolId);

    const updated = tool.update(changes);
    if (changes.credentialId) {
      await this.ensureHeaderCredential(changes.credentialId);
    }

    await this.tools.save(updated);
    return toToolOutput(updated);
  }

  private async ensureHeaderCredential(credentialId: string): Promise<void> {
    const credential = await this.findCredential.execute({
      credentialId,
      type: 'http_header',
    });
    if (!credential) throw new ToolCredentialNotFoundError(credentialId);
  }
}
