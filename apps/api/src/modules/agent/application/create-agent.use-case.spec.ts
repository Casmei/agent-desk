import { describe, expect, it } from 'vitest';
import type { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import { Agent } from '../domain/agent.entity.js';
import { AgentAlreadyExistsError } from '../domain/agent-already-exists.error.js';
import type { AgentPort } from './agent.port.js';
import { CreateAgent } from './create-agent.use-case.js';
import type { LlmProvider } from './llm-provider.port.js';

// No test here creates the agent with a credential; UpdateAgent covers the check.
const findCredential = {
  execute: async () => null,
} as unknown as FindCredential;
const llm: LlmProvider = {
  credentialType: 'openrouter',
  complete: async () => {
    throw new Error('unused');
  },
};

function createWith(existing: Agent[]) {
  const saved: Agent[] = [];
  const agents: AgentPort = {
    list: async () => existing,
    findById: async () => null,
    save: async (agent) => {
      saved.push(agent);
    },
  };
  return { create: new CreateAgent(agents, findCredential, llm), saved };
}

const businessId = '00000000-0000-7000-8000-00000000b001';
const settings = {
  name: 'Atendente da loja',
  model: 'openai/gpt-4o-mini',
  instructions: 'Você atende os clientes da loja.',
};
const store = { businessId, ...settings };

describe('CreateAgent', () => {
  it('creates the agent with the documented defaults for the missing limits', async () => {
    const { create, saved } = createWith([]);

    const output = await create.execute(store);

    expect(saved).toHaveLength(1);
    expect(output).toMatchObject({
      id: saved[0]?.id,
      ...settings,
      historyMessageCount: 20,
      maxIterations: 5,
      maxInterruptions: 3,
      spendingLimitPerConversationMicroUsd: null,
      spendingLimitPerDayMicroUsd: null,
    });
  });

  it('refuses a second agent, since the MVP has only one', async () => {
    const { create, saved } = createWith([Agent.create(store)]);

    await expect(create.execute(store)).rejects.toBeInstanceOf(
      AgentAlreadyExistsError,
    );
    expect(saved).toHaveLength(0);
  });
});
