import type { ContactResponseDto } from '@/api/generated/model';

const clock = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
});
const shortDate = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
});
const longDate = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'long',
});

/** The profile name the contact chose in the channel, or the phone when there is none. */
export function contactName(contact: ContactResponseDto): string {
  const { profileName, phone } = contact.details as {
    profileName?: string;
    phone?: string;
  };
  return profileName ?? phone ?? contact.address.split('@')[0] ?? '';
}

export function initials(name: string): string {
  const words = name.split(/\s+/).filter((word) => /\p{L}/u.test(word));
  const letters = [words[0], words.length > 1 ? words.at(-1) : undefined]
    .map((word) => word?.[0] ?? '')
    .join('');
  return letters.toUpperCase() || '#';
}

export function clockTime(at: Date): string {
  return clock.format(at);
}

function daysBetween(at: Date, now: Date): number {
  const startOf = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  return Math.round((startOf(now) - startOf(at)) / 86_400_000);
}

/** "14:32" today, "Ontem" yesterday, "27/11" before that. */
export function listTime(at: Date, now: Date): string {
  const days = daysBetween(at, now);
  if (days === 0) return clockTime(at);
  if (days === 1) return 'Ontem';
  return shortDate.format(at);
}

/** "Hoje", "Ontem" or "27 de novembro", for the day separators of the thread. */
export function dayLabel(at: Date, now: Date): string {
  const days = daysBetween(at, now);
  if (days === 0) return 'Hoje';
  if (days === 1) return 'Ontem';
  return longDate.format(at);
}

export function dayKey(at: Date): string {
  return `${at.getFullYear()}-${at.getMonth()}-${at.getDate()}`;
}
