import { describe, expect, it } from 'vitest';
import { agentInstructions } from './agent-instructions.js';
import { Agent } from './agent.entity.js';
import { REPLY_FORMAT_INSTRUCTION } from './reply-parts.js';
import { Skill } from './skill.entity.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const agent = Agent.create({
  businessId,
  name: 'Atendente da loja',
  model: 'openai/gpt-4o-mini',
  instructions: 'Você atende os clientes da loja.',
});

describe('agentInstructions', () => {
  it('puts each skill after the agent instructions, as a titled section', () => {
    const exchanges = Skill.create({
      businessId,
      name: 'Política de trocas',
      instructions: 'Trocas em até 7 dias com nota fiscal.',
    });
    const hours = Skill.create({
      businessId,
      name: 'Horário',
      instructions: 'Abrimos de segunda a sábado, das 9h às 18h.',
    });

    expect(agentInstructions(agent, [exchanges, hours])).toBe(
      [
        'Você atende os clientes da loja.',
        '## Política de trocas',
        'Trocas em até 7 dias com nota fiscal.',
        '## Horário',
        'Abrimos de segunda a sábado, das 9h às 18h.',
        REPLY_FORMAT_INSTRUCTION,
      ].join('\n\n'),
    );
  });

  it('is the agent instructions and the reply format instruction when no skill is associated', () => {
    expect(agentInstructions(agent, [])).toBe(
      ['Você atende os clientes da loja.', REPLY_FORMAT_INSTRUCTION].join(
        '\n\n',
      ),
    );
  });
});
