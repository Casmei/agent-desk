import { describe, expect, it } from 'vitest';
import type { CredentialPort } from '../../credentials/application/credential.port.js';
import { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import { Credential } from '../../credentials/domain/credential.entity.js';
import { ChannelConnection } from '../domain/channel-connection.entity.js';
import type { ChannelConnectionPort } from './channel-connection.port.js';
import type { ChannelConnector } from './channel-connector.port.js';
import { ShowTypingInChannel } from './show-typing.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const credential = Credential.register({
  businessId,
  type: 'evolution',
  name: 'Evolution da loja',
  settings: { baseUrl: 'http://evolution:8080' },
  secrets: { apiKey: 'evo-api-key-123' },
});

const connection = ChannelConnection.register({
  businessId,
  channel: 'whatsapp',
  connector: 'evolution',
  connectorSettings: { instanceName: 'store' },
  credentialId: credential.id,
}).connection;

const typing = {
  businessId,
  channelConnectionId: connection.id,
  contactAddress: '100000000000001@lid',
  durationMs: 1500,
};

function connectorWith(showTyping?: ChannelConnector['showTyping']) {
  const connector: ChannelConnector = {
    credentialType: 'evolution',
    normalizeInbound: () => ({ kind: 'group' }),
    statusOf: async () => 'connected',
    sendText: async () => ({ externalId: 'unused' }),
    sendImage: async () => ({ externalId: 'unused' }),
    ...(showTyping && { showTyping }),
  };
  return connector;
}

const connections: ChannelConnectionPort = {
  save: async () => {},
  list: async () => [connection],
  findById: async () => connection,
  findForWebhook: async () => null,
};

const credentials: CredentialPort = {
  list: async () => [],
  findById: async () => credential,
  save: async () => {},
  remove: async () => {},
};

function showTypingWith(connector: ChannelConnector) {
  return new ShowTypingInChannel(
    connections,
    new FindCredential(credentials),
    connector,
  );
}

describe('ShowTypingInChannel', () => {
  it('shows typing to the contact when the connector can', async () => {
    const shown: { address: string; durationMs: number }[] = [];
    const connector = connectorWith(
      async (_connection, _credential, presence) => {
        shown.push(presence);
      },
    );

    await showTypingWith(connector).execute(typing);

    expect(shown).toEqual([
      { address: '100000000000001@lid', durationMs: 1500 },
    ]);
  });

  it('does nothing when the connector cannot show typing', async () => {
    await expect(
      showTypingWith(connectorWith()).execute(typing),
    ).resolves.toBeUndefined();
  });
});
