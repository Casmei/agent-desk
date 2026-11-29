import { defineConfig } from 'orval';

export default defineConfig({
  agentDesk: {
    input: { target: './openapi.json' },
    output: {
      mode: 'tags-split',
      target: './src/api/generated',
      schemas: './src/api/generated/model',
      client: 'react-query',
      clean: true,
      override: {
        fetch: { includeHttpResponseReturnType: false },
        mutator: { path: './src/api/http-client.ts', name: 'httpClient' },
        // Nest names operations "ChannelConnectionsController_list"; drop the
        // "Controller_" noise so the hooks read useChannelConnectionsList.
        operationName: (operation) =>
          operation
            .operationId!.replace(/Controller_(\w)/, (_, c: string) =>
              c.toUpperCase(),
            )
            .replace(/^\w/, (c) => c.toLowerCase()),
      },
    },
  },
});
