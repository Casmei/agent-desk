import type { ToolMethod } from '../domain/tool.entity.js';

export interface ToolRequest {
  method: ToolMethod;
  /** URI Template filled in with the arguments. */
  url: string;
  arguments: Record<string, unknown>;
  headers: Record<string, string>;
  /** Sent as JSON by the methods that carry a body (POST, PUT, PATCH). */
  body: Record<string, unknown>;
}

export type ToolResponse =
  | { ok: true; body: string }
  /** Timeout, network error or an HTTP error status; body is what the system answered, if it did. */
  | { ok: false; error: string; body: string | null };

export abstract class ToolCaller {
  abstract call(request: ToolRequest): Promise<ToolResponse>;
}
