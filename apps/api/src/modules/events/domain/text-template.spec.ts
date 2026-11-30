import { describe, expect, it } from 'vitest';
import { renderTextTemplate } from './text-template.js';

describe('renderTextTemplate', () => {
  it('replaces the variables with the data of the event', () => {
    expect(
      renderTextTemplate(
        'Cliente: {{contact.name}}\nResumo: {{data.summary}}',
        {
          contact: { name: 'Maria' },
          data: { summary: 'Quer trocar um pedido.' },
        },
      ),
    ).toBe('Cliente: Maria\nResumo: Quer trocar um pedido.');
  });

  it('leaves a missing or empty variable blank', () => {
    expect(
      renderTextTemplate(
        '[{{data.summary}}][{{data.nothing}}][{{ contact.phone }}]',
        {
          data: { summary: null },
          contact: {},
        },
      ),
    ).toBe('[][][]');
  });
});
