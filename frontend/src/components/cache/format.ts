export function formatTtlRemaining(expiresAt: number | null): string {
  if (!expiresAt) return "No expiry";
  const diffSec = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`;
  return `${(diffSec / 3600).toFixed(1)}h`;
}

export function formatSimilarity(score: number | null): string {
  return score !== null ? `${(score * 100).toFixed(1)}%` : "—";
}
