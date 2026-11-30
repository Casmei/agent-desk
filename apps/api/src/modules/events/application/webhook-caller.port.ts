export interface WebhookRequest {
  url: string;
  headers: Record<string, string>;
  body: unknown;
}

/** Timeout, network error and a status outside 2xx are failures. */
export type WebhookResponse = { ok: true } | { ok: false; error: string };

export abstract class WebhookCaller {
  abstract post(request: WebhookRequest): Promise<WebhookResponse>;
}
