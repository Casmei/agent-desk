import { Injectable } from '@nestjs/common';
import { type ToolOutput, ToolPort, toToolOutput } from './tool.port.js';

@Injectable()
export class ListToolsByIds {
  constructor(private readonly tools: ToolPort) {}

  /** The tools that exist among the ids, in the order of the ids. */
  async execute({ toolIds }: { toolIds: string[] }): Promise<ToolOutput[]> {
    const tools = await this.tools.findByIds(toolIds);
    return toolIds.flatMap((id) => {
      const tool = tools.find((candidate) => candidate.id === id);
      return tool ? [toToolOutput(tool)] : [];
    });
  }
}
