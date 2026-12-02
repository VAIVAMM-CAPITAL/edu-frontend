export function postedTime(iso: string, now: number): string {
  const date = Date.parse(iso);
  if (!Number.isFinite(date)) return "Posted recently";
  const minutes = Math.max(0, Math.floor((now - date) / 60_000));
  if (minutes < 1) return "Posted just now";
  if (minutes < 60) return `Posted ${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Posted ${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.floor(hours / 24);
  return `Posted ${days} ${days === 1 ? "day" : "days"} ago`;
}
