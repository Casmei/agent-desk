import type { Tool } from '../domain/tool.entity.js';

export abstract class ToolPort {
  abstract list(businessId: string): Promise<Tool[]>;
  abstract findById(businessId: string, id: string): Promise<Tool | null>;
  abstract findByIds(businessId: string, ids: string[]): Promise<Tool[]>;
  /** Inserts or updates; fails with ToolNameTakenError when another tool of the business has the name. */
  abstract save(tool: Tool): Promise<void>;
  abstract remove(businessId: string, id: string): Promise<void>;
}

export type ToolOutput = Pick<
  Tool,
  | 'id'
  | 'name'
  | 'description'
  | 'parameters'
  | 'method'
  | 'url'
  | 'credentialId'
  | 'createdAt'
  | 'updatedAt'
>;

export function toToolOutput(tool: Tool): ToolOutput {
  return {
    id: tool.id,
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters,
    method: tool.method,
    url: tool.url,
    credentialId: tool.credentialId,
    createdAt: tool.createdAt,
    updatedAt: tool.updatedAt,
  };
}
