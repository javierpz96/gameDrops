export function formatDealEndsAt(isoDate: string): string {
  const endsAt = new Date(isoDate);
  const diffMs = endsAt.getTime() - Date.now();

  if (diffMs <= 0) return "Finalizada";

  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return days === 1 ? "Termina mañana" : `Termina en ${days} días`;
}
