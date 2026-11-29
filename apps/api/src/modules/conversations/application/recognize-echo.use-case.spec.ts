import { describe, expect, it } from 'vitest';
import type { MessagePort } from './message.port.js';
import { RecognizeEcho } from './recognize-echo.use-case.js';

function recognizeWith(knownExternalIds: string[]) {
  const messages = {
    hasExternalId: async (_channelConnectionId: string, externalId: string) =>
      knownExternalIds.includes(externalId),
  } as unknown as MessagePort;
  return new RecognizeEcho(messages);
}

describe('RecognizeEcho', () => {
  it('recognizes an own message with the external id of a message the system sent', async () => {
    const recognize = recognizeWith(['SENTMSG00000001']);

    expect(
      await recognize.execute({
        channelConnectionId: 'connection-id',
        externalId: 'SENTMSG00000001',
      }),
    ).toBe(true);
  });

  it('does not take an own message with an unknown external id for an echo', async () => {
    const recognize = recognizeWith(['SENTMSG00000001']);

    expect(
      await recognize.execute({
        channelConnectionId: 'connection-id',
        externalId: 'PHONEMSG0000001',
      }),
    ).toBe(false);
  });
});
