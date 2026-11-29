import { describe, expect, it } from 'vitest';
import { Agent } from '../domain/agent.entity.js';
import { AgentAlreadyExistsError } from '../domain/agent-already-exists.error.js';
import type { AgentPort } from './agent.port.js';
import { CreateAgent } from './create-agent.use-case.js';

function createWith(existing: Agent[]) {
  const saved: Agent[] = [];
  const agents: AgentPort = {
    list: async () => existing,
    findById: async () => null,
    save: async (agent) => {
      saved.push(agent);
    },
  };
  return { create: new CreateAgent(agents), saved };
}

const store = {
  name: 'Atendente da loja',
  model: 'openai/gpt-4o-mini',
  instructions: 'Você atende os clientes da loja.',
};

describe('CreateAgent', () => {
  it('creates the agent with the documented defaults for the missing limits', async () => {
    const { create, saved } = createWith([]);

    const output = await create.execute(store);

    expect(saved).toHaveLength(1);
    expect(output).toMatchObject({
      id: saved[0]?.id,
      ...store,
      historyMessageCount: 20,
      maxIterations: 5,
      maxInterruptions: 3,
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
