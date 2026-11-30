import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';

/** A local HTTP server standing in for an n8n webhook in tests. */
export interface WebhookReceiver {
  url(path: string): string;
  requests: { path: string; headers: IncomingHttpHeaders; body: unknown }[];
  /** Paths answer 200 unless told otherwise. */
  answer(path: string, status: number): void;
  close(): Promise<void>;
}

export async function startWebhookReceiver(): Promise<WebhookReceiver> {
  const statuses = new Map<string, number>();
  const requests: WebhookReceiver['requests'] = [];
  const server = createServer(async (req, res) => {
    const path = req.url ?? '';
    let raw = '';
    for await (const chunk of req) raw += chunk;
    requests.push({
      path,
      headers: req.headers,
      body: raw ? JSON.parse(raw) : undefined,
    });
    res.writeHead(statuses.get(path) ?? 200).end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    url: (path) => `http://127.0.0.1:${port}${path}`,
    requests,
    answer: (path, status) => statuses.set(path, status),
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}
