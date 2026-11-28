import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

// A local HTTP server standing in for an Evolution instance in tests.
export interface FakeEvolutionServer {
  baseUrl: string;
  requests: { method: string; path: string; headers: IncomingHttpHeaders }[];
  respond(path: string, status: number, body: unknown): void;
  close(): Promise<void>;
}

export async function startFakeEvolution(): Promise<FakeEvolutionServer> {
  const responses = new Map<string, { status: number; body: unknown }>();
  const requests: FakeEvolutionServer['requests'] = [];
  const server: Server = createServer((req, res) => {
    const path = req.url ?? '';
    requests.push({ method: req.method ?? '', path, headers: req.headers });
    const response = responses.get(path) ?? { status: 404, body: {} };
    res.writeHead(response.status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(response.body));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    requests,
    respond: (path, status, body) => responses.set(path, { status, body }),
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}
