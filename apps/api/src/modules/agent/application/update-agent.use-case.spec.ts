import { describe, expect, it } from 'vitest';
import type {
  CredentialWithSecrets,
  FindCredential,
} from '../../credentials/application/find-credential.use-case.js';
import { Agent } from '../domain/agent.entity.js';
import { AgentCredentialNotFoundError } from '../domain/agent-credential-not-found.error.js';
import { AgentNotFoundError } from '../domain/agent-not-found.error.js';
import type { AgentPort } from './agent.port.js';
import type { LlmProvider } from './llm-provider.port.js';
import { UpdateAgent } from './update-agent.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const openRouterCredential: CredentialWithSecrets = {
  id: '00000000-0000-7000-8000-0000000000c9',
  type: 'openrouter',
  settings: {},
  secrets: { apiKey: 'sk-or-v1-secret' },
};

function updateWith(found: Agent | null) {
  const saved: Agent[] = [];
  const agents: AgentPort = {
    list: async () => [],
    findById: async () => found,
    save: async (agent) => {
      saved.push(agent);
    },
  };
  // FindCredential answers null for an unknown id or a credential of another type.
  const findCredential = {
    execute: async ({ credentialId }: { credentialId: string }) =>
      credentialId === openRouterCredential.id ? openRouterCredential : null,
  } as unknown as FindCredential;
  const llm: LlmProvider = {
    credentialType: 'openrouter',
    complete: async () => {
      throw new Error('unused');
    },
  };
  return { update: new UpdateAgent(agents, findCredential, llm), saved };
}

const agent = Agent.create({
  businessId,
  name: 'Atendente da loja',
  model: 'openai/gpt-4o-mini',
  instructions: 'Você atende os clientes da loja.',
  maxIterations: 8,
});

describe('UpdateAgent', () => {
  it('changes only the given fields and keeps the others', async () => {
    const { update, saved } = updateWith(agent);

    const output = await update.execute({
      businessId,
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

  it('sets the spending limits and clears one with null', async () => {
    const { update } = updateWith(
      agent.update({ spendingLimitPerConversationMicroUsd: 500_000 }),
    );

    const output = await update.execute({
      businessId,
      agentId: agent.id,
      spendingLimitPerConversationMicroUsd: null,
      spendingLimitPerDayMicroUsd: 5_000_000,
    });

    expect(output).toMatchObject({
      spendingLimitPerConversationMicroUsd: null,
      spendingLimitPerDayMicroUsd: 5_000_000,
    });
  });

  it('keeps the spending limits when they are not given', async () => {
    const { update } = updateWith(
      agent.update({ spendingLimitPerDayMicroUsd: 5_000_000 }),
    );

    const output = await update.execute({
      businessId,
      agentId: agent.id,
      name: 'Outro',
    });

    expect(output.spendingLimitPerDayMicroUsd).toBe(5_000_000);
  });

  it('points the agent to an openrouter credential', async () => {
    const { update } = updateWith(agent);

    const output = await update.execute({
      businessId,
      agentId: agent.id,
      credentialId: openRouterCredential.id,
    });

    expect(output.credentialId).toBe(openRouterCredential.id);
  });

  it('fails when the credential is not an openrouter credential', async () => {
    const { update, saved } = updateWith(agent);

    await expect(
      update.execute({
        businessId,
        agentId: agent.id,
        credentialId: '00000000-0000-7000-8000-0000000000e1',
      }),
    ).rejects.toBeInstanceOf(AgentCredentialNotFoundError);
    expect(saved).toHaveLength(0);
  });

  it('fails when the agent does not exist', async () => {
    const { update, saved } = updateWith(null);

    await expect(
      update.execute({ businessId, agentId: agent.id, name: 'Outro' }),
    ).rejects.toBeInstanceOf(AgentNotFoundError);
    expect(saved).toHaveLength(0);
  });
});
