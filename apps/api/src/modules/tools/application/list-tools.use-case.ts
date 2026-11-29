import { Injectable } from '@nestjs/common';
import { type ToolOutput, ToolPort, toToolOutput } from './tool.port.js';

@Injectable()
export class ListTools {
  constructor(private readonly tools: ToolPort) {}

  async execute(): Promise<ToolOutput[]> {
    const tools = await this.tools.list();
    return tools.map(toToolOutput);
  }
}
