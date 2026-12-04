import { describe, expect, it } from 'vitest';
import { Agent } from './agent.entity.js';
import {
  AgentContext,
  type ContextMessage,
  type ContextToolCall,
} from './agent-context.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const agent = Agent.create({
  businessId,
  name: 'Atendente da loja',
  model: 'openai/gpt-4o-mini',
  instructions: 'Você atende os clientes da loja.',
});
const stockCall: ContextToolCall = {
  id: '00000000-0000-7000-8000-0000000000e1',
  toolName: 'consultar_estoque',
  arguments: {},
  status: 'succeeded',
  response: '{"totalDeAparelhos":1}',
  error: null,
  calledAt: new Date('2026-11-29T21:25:29Z'),
};
const history: ContextMessage[] = [
  {
    author: 'contact',
    content: '3',
    isAudio: false,
    isImage: false,
    inReplyTo: null,
    sentAt: new Date('2026-11-29T21:25:16Z'),
  },
  {
    author: 'agent',
    content: 'O que tenho agora é o Realme C71 128GB.',
    isAudio: false,
    isImage: false,
    inReplyTo: null,
    sentAt: new Date('2026-11-29T21:25:35Z'),
  },
];

describe('AgentContext', () => {
  it('places a past tool call between the contact message and the reply of its run', () => {
    const context = AgentContext.build({
      agent,
      skills: [],
      history,
      toolCalls: [stockCall],
    });

    expect(context.entries.slice(1)).toEqual([
      { kind: 'contact_message', text: '3' },
      {
        kind: 'tool_call',
        id: stockCall.id,
        toolName: 'consultar_estoque',
        arguments: {},
        result: '{"totalDeAparelhos":1}',
      },
      { kind: 'reply', text: 'O que tenho agora é o Realme C71 128GB.' },
    ]);
  });

  it('shows an image sent in the conversation as a note before its caption', () => {
    const context = AgentContext.build({
      agent,
      skills: [],
      history: [
        {
          author: 'agent',
          content: '📱 Realme C71 128gb',
          isAudio: false,
          isImage: true,
          inReplyTo: null,
          sentAt: new Date('2026-11-29T21:25:35Z'),
        },
      ],
      toolCalls: [],
    });

    expect(context.entries.at(-1)).toEqual({
      kind: 'reply',
      text: '[foto enviada] 📱 Realme C71 128gb',
    });
  });

  it('shows the earlier message a contact replied to before the reply', () => {
    const context = AgentContext.build({
      agent,
      skills: [],
      history: [
        {
          author: 'contact',
          content: 'Gostei desse aqui',
          isAudio: false,
          isImage: false,
          inReplyTo: {
            author: 'agent',
            content: 'iPhone 12 Pro Max 128gb',
            isAudio: false,
            isImage: true,
          },
          sentAt: new Date('2026-11-29T21:26:00Z'),
        },
      ],
      toolCalls: [],
    });

    expect(context.entries.at(-1)).toEqual({
      kind: 'contact_message',
      text: '[em resposta a: "[foto enviada] iPhone 12 Pro Max 128gb"] Gostei desse aqui',
    });
  });

  it('gives a failed tool call the error result the model got at call time', () => {
    const failed: ContextToolCall = {
      ...stockCall,
      status: 'failed',
      response: '{"down":true}',
      error: 'HTTP 503',
    };

    const context = AgentContext.build({
      agent,
      skills: [],
      history,
      toolCalls: [failed],
    });

    expect(context.entries).toContainEqual(
      expect.objectContaining({
        kind: 'tool_call',
        result: '{"error":"HTTP 503"}',
      }),
    );
  });
});
