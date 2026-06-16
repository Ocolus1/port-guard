export function formatTime(value?: string): string {
  if (!value) return "Never";
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit"
  }).format(new Date(value));
}

export function shortPath(value?: string): string {
  if (!value) return "Unavailable";
  const parts = value.split(/[\\/]/).filter(Boolean);
  return parts.length <= 3 ? value : `...\\${parts.slice(-3).join("\\")}`;
}
