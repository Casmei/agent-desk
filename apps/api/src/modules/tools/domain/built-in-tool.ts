/** The name of the BuiltInTool every agent has (M6.5); no tool may take it. */
export const HANDOFF_TO_HUMAN = 'handoff_to_human';

export const HANDOFF_REQUEST_REASONS = [
  'customer_asked_for_human',
  'agent_cannot_help',
] as const;

/** What the model sees of handoff_to_human; it needs no registration (REQ-TL-06). */
export const HANDOFF_TO_HUMAN_TOOL = {
  name: HANDOFF_TO_HUMAN,
  description:
    'Passa a conversa para uma pessoa da equipe. Use quando o cliente pedir para falar com uma pessoa ou quando você não souber resolver. Depois de chamar, não responda mais nada: uma pessoa continua o atendimento.',
  parameters: {
    type: 'object',
    properties: {
      reason: {
        type: 'string',
        enum: [...HANDOFF_REQUEST_REASONS],
        description:
          'customer_asked_for_human: o cliente pediu uma pessoa. agent_cannot_help: você não sabe resolver.',
      },
      summary: {
        type: 'string',
        description:
          'Resumo curto para a pessoa que vai assumir: quem é o cliente, o que ele quer e o que já foi dito.',
      },
    },
    required: ['reason', 'summary'],
  },
};
