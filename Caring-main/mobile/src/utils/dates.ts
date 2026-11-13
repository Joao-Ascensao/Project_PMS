const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];
const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const WEEKDAY_INITIALS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

/** Converte 'AAAA-MM-DD' numa data local (sem problemas de fuso horário). */
export function parseDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayLabel(now = new Date()) {
  return `Hoje · ${now.getDate()} de ${MONTHS[now.getMonth()]}`;
}

export function weekdayInitial(day: string) {
  return WEEKDAY_INITIALS[parseDay(day).getDay()];
}

export function weekdayName(day: string) {
  return WEEKDAYS[parseDay(day).getDay()];
}

export function dayMonth(day: string, short = false) {
  const date = parseDay(day);
  return short ? `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}` : `${date.getDate()} de ${MONTHS[date.getMonth()]}`;
}

/** 3 → "3"; 3.5 → "3,5" */
export function formatScore(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace('.', ',');
}

export function formatClock(totalSeconds: number) {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
