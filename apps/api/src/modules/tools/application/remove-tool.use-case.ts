import { Injectable } from '@nestjs/common';
import { ToolNotFoundError } from '../domain/tool-not-found.error.js';
import { ToolPort } from './tool.port.js';

@Injectable()
export class RemoveTool {
  constructor(private readonly tools: ToolPort) {}

  async execute({ toolId }: { toolId: string }): Promise<void> {
    const tool = await this.tools.findById(toolId);
    if (!tool) throw new ToolNotFoundError(toolId);

    await this.tools.remove(toolId);
  }
}
