import { parseTemplate, type PrimitiveValue } from 'url-template';
import {
  ToolCaller,
  type ToolRequest,
  type ToolResponse,
} from '../application/tool-caller.port.js';

const METHODS_WITH_BODY = new Set(['POST', 'PUT', 'PATCH']);

export class HttpToolCaller implements ToolCaller {
  constructor(private readonly timeoutMs: number) {}

  async call(request: ToolRequest): Promise<ToolResponse> {
    const withBody = METHODS_WITH_BODY.has(request.method);
    try {
      const response = await fetch(urlOf(request), {
        method: request.method,
        headers: {
          ...request.headers,
          ...(withBody && { 'content-type': 'application/json' }),
        },
        ...(withBody && { body: JSON.stringify(request.body) }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      const body = await response.text();
      return response.ok
        ? { ok: true, body }
        : { ok: false, error: `HTTP ${response.status}`, body };
    } catch (error) {
      return { ok: false, error: this.failureOf(error), body: null };
    }
  }

  private failureOf(error: unknown): string {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      return `timed out after ${this.timeoutMs} ms`;
    }
    return `network error: ${error instanceof Error ? error.message : String(error)}`;
  }
}

function urlOf(request: ToolRequest): string {
  // The template takes primitives and lists; anything else goes as JSON text.
  const values = Object.fromEntries(
    Object.entries(request.arguments).map(([name, value]) => [
      name,
      isTemplateValue(value) ? value : JSON.stringify(value),
    ]),
  );
  return parseTemplate(request.url).expand(values);
}

function isTemplateValue(
  value: unknown,
): value is PrimitiveValue | PrimitiveValue[] {
  const isPrimitive = (item: unknown) =>
    item === null || ['string', 'number', 'boolean'].includes(typeof item);
  return Array.isArray(value) ? value.every(isPrimitive) : isPrimitive(value);
}
