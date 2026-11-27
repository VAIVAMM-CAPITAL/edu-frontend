/** datetime-local must display local wall time, not a UTC string without its offset. */
export function toLocalDateTime(value: Date | string): string {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
