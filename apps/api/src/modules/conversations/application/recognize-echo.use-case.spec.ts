import { describe, expect, it } from 'vitest';
import type { MessageContent } from '../domain/message.entity.js';
import type { MessagePort } from './message.port.js';
import { RecognizeEcho } from './recognize-echo.use-case.js';

function recognizeWith({
  knownExternalIds = [],
  pendingTexts = [],
}: {
  knownExternalIds?: string[];
  pendingTexts?: string[];
}) {
  const messages = {
    hasExternalId: async (
      _businessId: string,
      _channelConnectionId: string,
      externalId: string,
    ) => knownExternalIds.includes(externalId),
    hasPendingOutbound: async ({ text }: { text: string }) =>
      pendingTexts.includes(text),
  } as unknown as MessagePort;
  return new RecognizeEcho(messages);
}

function ownMessage(externalId: string, content: MessageContent) {
  return {
    businessId: 'business-1',
    channelConnectionId: 'connection-id',
    contactAddress: '100000000000001@lid',
    externalId,
    content,
  };
}

describe('RecognizeEcho', () => {
  it('recognizes an own message with the external id of a message the system sent', async () => {
    const recognize = recognizeWith({ knownExternalIds: ['SENTMSG00000001'] });

    expect(
      await recognize.execute(
        ownMessage('SENTMSG00000001', { type: 'text', text: 'Oi' }),
      ),
    ).toBe(true);
  });

  it('does not take an own message with an unknown external id for an echo', async () => {
    const recognize = recognizeWith({ knownExternalIds: ['SENTMSG00000001'] });

    expect(
      await recognize.execute(
        ownMessage('PHONEMSG0000001', { type: 'text', text: 'Oi' }),
      ),
    ).toBe(false);
  });

  it('recognizes the echo that arrives before the delivery recorded its external id', async () => {
    const recognize = recognizeWith({ pendingTexts: ['Temos sim!'] });

    expect(
      await recognize.execute(
        ownMessage('SENTMSG00000001', { type: 'text', text: 'Temos sim!' }),
      ),
    ).toBe(true);
  });

  it('does not take an own audio for an echo, since the system only sends text', async () => {
    const recognize = recognizeWith({ pendingTexts: ['[mensagem em áudio]'] });

    expect(
      await recognize.execute(ownMessage('PHONEMSG0000001', { type: 'audio' })),
    ).toBe(false);
  });
});
