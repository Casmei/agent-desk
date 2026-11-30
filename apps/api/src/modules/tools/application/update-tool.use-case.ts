import { Injectable } from '@nestjs/common';
import { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import type { ToolChanges } from '../domain/tool.entity.js';
import { ToolCredentialNotFoundError } from '../domain/tool-credential-not-found.error.js';
import { ToolNotFoundError } from '../domain/tool-not-found.error.js';
import { type ToolOutput, ToolPort, toToolOutput } from './tool.port.js';

export interface UpdateToolInput extends ToolChanges {
  businessId: string;
  toolId: string;
}

@Injectable()
export class UpdateTool {
  constructor(
    private readonly tools: ToolPort,
    private readonly findCredential: FindCredential,
  ) {}

  async execute({
    businessId,
    toolId,
    ...changes
  }: UpdateToolInput): Promise<ToolOutput> {
    const tool = await this.tools.findById(businessId, toolId);
    if (!tool) throw new ToolNotFoundError(toolId);

    const updated = tool.update(changes);
    if (changes.credentialId) {
      await this.ensureHeaderCredential(businessId, changes.credentialId);
    }

    await this.tools.save(updated);
    return toToolOutput(updated);
  }

  private async ensureHeaderCredential(
    businessId: string,
    credentialId: string,
  ): Promise<void> {
    const credential = await this.findCredential.execute({
      businessId,
      credentialId,
      type: 'http_header',
    });
    if (!credential) throw new ToolCredentialNotFoundError(credentialId);
  }
}
