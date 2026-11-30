import { describe, expect, it } from 'vitest';
import type {
  HandOffConversation,
  HandOffConversationInput,
} from './hand-off-conversation.use-case.js';
import { TakeOverConversation } from './take-over-conversation.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';
const conversationId = '00000000-0000-7000-8000-0000000000c1';

function takeOverWith(handedOff: boolean) {
  const handOffs: HandOffConversationInput[] = [];
  const handOffConversation = {
    execute: async (input: HandOffConversationInput) => {
      handOffs.push(input);
      return handedOff;
    },
  } as unknown as HandOffConversation;
  return { takeOver: new TakeOverConversation(handOffConversation), handOffs };
}

describe('TakeOverConversation', () => {
  it('hands the conversation over to the human with the reason human_takeover', async () => {
    const { takeOver, handOffs } = takeOverWith(true);

    const takenOver = await takeOver.execute({ businessId, conversationId });

    expect(handOffs).toEqual([
      { businessId, conversationId, reason: 'human_takeover', summary: null },
    ]);
    expect(takenOver).toEqual({
      conversationId,
      owner: { type: 'human' },
      takenOver: true,
    });
  });

  it('says so when the human already owned the conversation', async () => {
    const { takeOver } = takeOverWith(false);

    expect(await takeOver.execute({ businessId, conversationId })).toEqual({
      conversationId,
      owner: { type: 'human' },
      takenOver: false,
    });
  });
});
