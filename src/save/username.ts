const MAX_LEN = 16;

export function sanitizeUsername(raw: string): string | null {
  const cleaned = raw
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_LEN)
    .trim();
  return cleaned.length > 0 ? cleaned : null;
}
