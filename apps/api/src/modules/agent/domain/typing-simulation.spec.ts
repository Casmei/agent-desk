import { describe, expect, it } from 'vitest';
import { typingDelayMs } from './typing-simulation.js';

describe('typingDelayMs', () => {
  it('grows with the size of the message', () => {
    expect(typingDelayMs('a'.repeat(100))).toBe(4000);
    expect(typingDelayMs('a'.repeat(150))).toBe(6000);
  });

  it('never goes below the minimum', () => {
    expect(typingDelayMs('Oi')).toBe(1000);
  });

  it('never goes above the maximum', () => {
    expect(typingDelayMs('a'.repeat(2000))).toBe(8000);
  });
});
