// Fixed in the MVP (REQ-AG-09): human typing speed, with a floor and a ceiling.
const CHARACTERS_PER_SECOND = 25;
const MIN_DELAY_MS = 1000;
const MAX_DELAY_MS = 8000;

/** How long "typing…" shows before a message of this size goes out. */
export function typingDelayMs(text: string): number {
  const delay = Math.round((text.length / CHARACTERS_PER_SECOND) * 1000);
  return Math.min(MAX_DELAY_MS, Math.max(MIN_DELAY_MS, delay));
}
