import type {
  AgentRunDiscardReason,
  HandoffReason,
} from '@/api/generated/model';
import type { Period } from './period-window';

export const HANDOFF_REASON_LABELS: Record<HandoffReason, string> = {
  customer_asked_for_human: 'Cliente pediu humano',
  agent_cannot_help: 'Agente não soube resolver',
  agent_run_failed: 'Falha na execução do agente',
  daily_limit_reached: 'Limite diário de envios',
  max_iterations_reached: 'Agente excedeu as tentativas',
  spending_limit_reached: 'Limite de gasto atingido',
  message_blocked: 'Resposta bloqueada pela lista negra',
  human_takeover: 'Você assumiu',
};

export const DISCARD_REASON_LABELS: Record<AgentRunDiscardReason, string> = {
  superseded_by_new_message: 'nova mensagem',
  human_takeover: 'humano assumiu',
  sending_paused: 'envios pausados',
  daily_limit_reached: 'limite diário',
  max_iterations_reached: 'tentativas esgotadas',
  handoff_requested: 'pediu humano',
  spending_limit_reached: 'limite de gasto',
  message_blocked: 'resposta bloqueada',
};

interface PeriodLabels {
  title: string;
  conversations: string;
  /** "hoje" or "em 7 dias", after a count. */
  suffix: string;
  comparison: string;
  chart: string;
}

export const PERIOD_LABELS: Record<Period, PeriodLabels> = {
  today: {
    title: 'Como está o atendimento hoje',
    conversations: 'Conversas hoje',
    suffix: 'hoje',
    comparison: 'vs. ontem',
    chart: 'Mensagens por hora',
  },
  '7d': {
    title: 'Como está o atendimento nos últimos 7 dias',
    conversations: 'Conversas em 7 dias',
    suffix: 'em 7 dias',
    comparison: 'vs. 7 dias anteriores',
    chart: 'Mensagens por dia',
  },
  '30d': {
    title: 'Como está o atendimento nos últimos 30 dias',
    conversations: 'Conversas em 30 dias',
    suffix: 'em 30 dias',
    comparison: 'vs. 30 dias anteriores',
    chart: 'Mensagens por dia',
  },
};

/** The share as a whole percentage, or a dash when there is nothing to divide by. */
export function percent(part: number, whole: number): string {
  return whole === 0 ? '—' : `${Math.round((part / whole) * 100)}%`;
}

/** The change against the previous window, or null when the previous one is empty. */
export function change(current: number, previous: number): number | null {
  return previous === 0
    ? null
    : Math.round(((current - previous) / previous) * 100);
}

/** Dollars from micro-dollars; amounts under a dollar keep a third decimal, like "US$ 0,023". */
export function formatUsd(microUsd: number): string {
  const dollars = microUsd / 1_000_000;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: dollars > 0 && dollars < 1 ? 3 : 2,
  }).format(dollars);
}

/** "1,8 mi", "12 mil". */
export function formatCompact(value: number): string {
  return new Intl.NumberFormat('pt-BR', { notation: 'compact' }).format(value);
}

export function greeting(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Bom dia';
  if (hour >= 12 && hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function hourIn(date: Date, timeZone: string): number {
  return Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      hour: 'numeric',
    }).format(date),
  );
}

/** "04/12" in the time zone. */
export function dayMonth(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone,
    day: '2-digit',
    month: '2-digit',
  }).format(date);
}

/** "há 4 min", "há 2 h", "há 3 dias". */
export function waitingSince(since: Date, now: Date): string {
  const minutes = Math.max(
    0,
    Math.floor((now.getTime() - since.getTime()) / 60_000),
  );
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  return `há ${days} ${days === 1 ? 'dia' : 'dias'}`;
}
