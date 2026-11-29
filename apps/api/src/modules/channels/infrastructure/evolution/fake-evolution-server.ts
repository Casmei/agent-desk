import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

// A local HTTP server standing in for an Evolution instance in tests.
export interface FakeEvolutionServer {
  baseUrl: string;
  requests: {
    method: string;
    path: string;
    headers: IncomingHttpHeaders;
    body: unknown;
  }[];
  /** `delayMs` holds the answer, like Evolution does while it shows typing. */
  respond(path: string, status: number, body: unknown, delayMs?: number): void;
  close(): Promise<void>;
}

export async function startFakeEvolution(): Promise<FakeEvolutionServer> {
  const responses = new Map<
    string,
    { status: number; body: unknown; delayMs: number }
  >();
  const requests: FakeEvolutionServer['requests'] = [];
  const server: Server = createServer(async (req, res) => {
    const path = req.url ?? '';
    let raw = '';
    for await (const chunk of req) raw += chunk;
    requests.push({
      method: req.method ?? '',
      path,
      headers: req.headers,
      body: raw ? JSON.parse(raw) : undefined,
    });
    const response = responses.get(path) ?? {
      status: 404,
      body: {},
      delayMs: 0,
    };
    await new Promise((resolve) => setTimeout(resolve, response.delayMs));
    res.writeHead(response.status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(response.body));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    requests,
    respond: (path, status, body, delayMs = 0) =>
      responses.set(path, { status, body, delayMs }),
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}
