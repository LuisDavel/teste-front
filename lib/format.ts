const TZ = "America/Sao_Paulo";
const time = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const date = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: TZ });
const dayKey = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: TZ });

export function formatTime(iso: string): string {
  return time.format(new Date(iso));
}

function dayNumber(d: Date): number {
  const [y, m, day] = dayKey.format(d).split("-").map(Number);
  return Date.UTC(y, m - 1, day) / 86_400_000;
}

export function formatDayLabel(iso: string, now: Date = new Date()): string {
  const diffDays = dayNumber(now) - dayNumber(new Date(iso));
  if (diffDays <= 0) return "Hoje";
  if (diffDays === 1) return "Ontem";
  return date.format(new Date(iso));
}
