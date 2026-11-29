import { describe, expect, it } from 'vitest';
import { Agent } from '../domain/agent.entity.js';
import { AgentNotFoundError } from '../domain/agent-not-found.error.js';
import type { AgentPort } from './agent.port.js';
import { UpdateAgent } from './update-agent.use-case.js';

function updateWith(found: Agent | null) {
  const saved: Agent[] = [];
  const agents: AgentPort = {
    list: async () => [],
    findById: async () => found,
    save: async (agent) => {
      saved.push(agent);
    },
  };
  return { update: new UpdateAgent(agents), saved };
}

const agent = Agent.create({
  name: 'Atendente da loja',
  model: 'openai/gpt-4o-mini',
  instructions: 'Você atende os clientes da loja.',
  maxIterations: 8,
});

describe('UpdateAgent', () => {
  it('changes only the given fields and keeps the others', async () => {
    const { update, saved } = updateWith(agent);

    const output = await update.execute({
      agentId: agent.id,
      model: 'anthropic/claude-haiku-4.5',
    });

    expect(saved[0]?.id).toBe(agent.id);
    expect(output).toMatchObject({
      name: 'Atendente da loja',
      model: 'anthropic/claude-haiku-4.5',
      instructions: 'Você atende os clientes da loja.',
      maxIterations: 8,
    });
  });

  it('fails when the agent does not exist', async () => {
    const { update, saved } = updateWith(null);

    await expect(
      update.execute({ agentId: agent.id, name: 'Outro' }),
    ).rejects.toBeInstanceOf(AgentNotFoundError);
    expect(saved).toHaveLength(0);
  });
});
