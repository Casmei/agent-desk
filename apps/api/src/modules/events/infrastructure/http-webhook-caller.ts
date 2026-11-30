import {
  WebhookCaller,
  type WebhookRequest,
  type WebhookResponse,
} from '../application/webhook-caller.port.js';

export class HttpWebhookCaller implements WebhookCaller {
  constructor(private readonly timeoutMs: number) {}

  async post(request: WebhookRequest): Promise<WebhookResponse> {
    try {
      const response = await fetch(request.url, {
        method: 'POST',
        headers: { ...request.headers, 'content-type': 'application/json' },
        body: JSON.stringify(request.body),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      return response.ok
        ? { ok: true }
        : { ok: false, error: `HTTP ${response.status}` };
    } catch (error) {
      return { ok: false, error: this.failureOf(error) };
    }
  }

  private failureOf(error: unknown): string {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      return `timed out after ${this.timeoutMs} ms`;
    }
    return `network error: ${error instanceof Error ? error.message : String(error)}`;
  }
}
