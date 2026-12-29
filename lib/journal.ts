export const DEFAULT_API_URL = 'http://localhost:3000';
export const MAX_ENTRY_LENGTH = 20000;
export const MIN_PASSWORD_LENGTH = 6;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function getApiBaseUrl(
  envUrl: string | undefined = process.env.EXPO_PUBLIC_API_URL
): string {
  const trimmed = envUrl?.trim();
  if (!trimmed) {
    return DEFAULT_API_URL;
  }
  return trimmed.replace(/\/+$/, '');
}

export function buildEntriesUrl(
  baseUrl: string,
  options: { limit?: number; cursor?: string | null } = {}
): string {
  const url = new URL(`${baseUrl.replace(/\/+$/, '')}/api/entries`);
  url.searchParams.set('limit', String(options.limit ?? 20));
  if (options.cursor) {
    url.searchParams.set('cursor', options.cursor);
  }
  return url.toString();
}

export function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatEntryDate(value: string | null | undefined): string {
  if (!value) {
    return 'Unknown date';
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return 'Unknown date';
  }
  return parsed.toLocaleDateString();
}

export function getEntryDisplayText(entry: {
  polished_html?: string | null;
  raw_text?: string | null;
}): string {
  if (entry.polished_html) {
    const stripped = stripHtml(entry.polished_html);
    if (stripped) {
      return stripped;
    }
  }
  return entry.raw_text?.trim() || '';
}

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim());
}

export function isValidPassword(password: string): boolean {
  return password.length >= MIN_PASSWORD_LENGTH;
}

export function isNonEmptyEntryText(text: string): boolean {
  return text.trim().length > 0 && text.trim().length <= MAX_ENTRY_LENGTH;
}

export function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  if (typeof error === 'string' && error.trim()) {
    return error;
  }
  return fallback;
}

export function parseApiError(payload: unknown, fallback: string): string {
  if (
    payload &&
    typeof payload === 'object' &&
    'error' in payload &&
    typeof (payload as { error: unknown }).error === 'string'
  ) {
    return (payload as { error: string }).error;
  }
  return fallback;
}
