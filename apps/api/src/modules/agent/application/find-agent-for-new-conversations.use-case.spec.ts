import { describe, expect, it } from 'vitest';
import { Agent } from '../domain/agent.entity.js';
import type { AgentPort } from './agent.port.js';
import { FindAgentForNewConversations } from './find-agent-for-new-conversations.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const store = {
  businessId,
  name: 'Atendente da loja',
  model: 'openai/gpt-4o-mini',
  instructions: 'Você atende os clientes da loja.',
};

function findWith(existing: Agent[]) {
  const agents: AgentPort = {
    list: async () => existing,
    findById: async () => null,
    save: async () => {},
  };
  return new FindAgentForNewConversations(agents);
}

describe('FindAgentForNewConversations', () => {
  it('returns the agent that takes new conversations', async () => {
    const agent = Agent.create(store);

    expect(await findWith([agent]).execute({ businessId })).toEqual({
      agentId: agent.id,
    });
  });

  it('returns nothing when there is no agent', async () => {
    expect(await findWith([]).execute({ businessId })).toBeNull();
  });

  it('returns nothing when the agent does not take new conversations', async () => {
    const agent = Agent.create({
      ...store,
      takesNewConversations: false,
    });

    expect(await findWith([agent]).execute({ businessId })).toBeNull();
  });
});
