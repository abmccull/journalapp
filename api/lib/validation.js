const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_ENTRY_LENGTH = 20000;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

function extractBearerToken(authorizationHeader) {
  if (!authorizationHeader || typeof authorizationHeader !== 'string') {
    return null;
  }
  const [scheme, token] = authorizationHeader.split(' ');
  if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) {
    return null;
  }
  return token;
}

function parseLimit(value) {
  if (value === undefined || value === null || value === '') {
    return { ok: true, limit: DEFAULT_LIMIT };
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_LIMIT) {
    return { ok: false, error: `limit must be an integer between 1 and ${MAX_LIMIT}` };
  }
  return { ok: true, limit: parsed };
}

function parseCursor(value) {
  if (value === undefined || value === null || value === '') {
    return { ok: true, cursor: null };
  }
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) {
    return { ok: false, error: 'cursor must be a YYYY-MM-DD date' };
  }
  return { ok: true, cursor: value };
}

function parseEntryId(value) {
  if (typeof value !== 'string' || !ID_PATTERN.test(value)) {
    return { ok: false, error: 'Invalid entry id' };
  }
  return { ok: true, id: value };
}

function parseRawText(value) {
  if (typeof value !== 'string') {
    return { ok: false, error: 'raw_text required' };
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return { ok: false, error: 'raw_text required' };
  }
  if (trimmed.length > MAX_ENTRY_LENGTH) {
    return { ok: false, error: `raw_text must be ${MAX_ENTRY_LENGTH} characters or fewer` };
  }
  return { ok: true, rawText: trimmed };
}

function nextCursorForPage(entries, limit) {
  if (!Array.isArray(entries) || entries.length < limit) {
    return null;
  }
  const last = entries[entries.length - 1];
  return last && last.date ? last.date : null;
}

module.exports = {
  DATE_PATTERN,
  ID_PATTERN,
  MAX_ENTRY_LENGTH,
  DEFAULT_LIMIT,
  MAX_LIMIT,
  extractBearerToken,
  parseLimit,
  parseCursor,
  parseEntryId,
  parseRawText,
  nextCursorForPage,
};
