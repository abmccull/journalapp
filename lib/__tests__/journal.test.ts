import {
  buildEntriesUrl,
  formatEntryDate,
  getApiBaseUrl,
  getEntryDisplayText,
  getErrorMessage,
  isNonEmptyEntryText,
  isValidEmail,
  isValidPassword,
  parseApiError,
  stripHtml,
} from '../journal';

describe('journal helpers', () => {
  it('falls back to the local API URL and strips trailing slashes', () => {
    expect(getApiBaseUrl(undefined)).toBe('http://localhost:3000');
    expect(getApiBaseUrl('https://api.example.com/')).toBe('https://api.example.com');
  });

  it('builds a paginated entries URL', () => {
    expect(buildEntriesUrl('http://localhost:3000', { limit: 20, cursor: '2026-12-01' })).toBe(
      'http://localhost:3000/api/entries?limit=20&cursor=2026-12-01'
    );
  });

  it('strips HTML from polished entries before display', () => {
    expect(stripHtml('<article><p>Hello <strong>world</strong></p></article>')).toBe('Hello world');
    expect(stripHtml('<script>alert(1)</script><p>Safe</p>')).toBe('Safe');
  });

  it('prefers polished text and falls back to raw text', () => {
    expect(
      getEntryDisplayText({
        polished_html: '<p>Polished day</p>',
        raw_text: 'raw',
      })
    ).toBe('Polished day');
    expect(getEntryDisplayText({ raw_text: '  just raw  ' })).toBe('just raw');
  });

  it('validates auth and entry input', () => {
    expect(isValidEmail('writer@example.com')).toBe(true);
    expect(isValidEmail('not-an-email')).toBe(false);
    expect(isValidPassword('12345')).toBe(false);
    expect(isValidPassword('123456')).toBe(true);
    expect(isNonEmptyEntryText('   ')).toBe(false);
    expect(isNonEmptyEntryText('Today I walked.')).toBe(true);
  });

  it('formats invalid dates without throwing', () => {
    expect(formatEntryDate('not-a-date')).toBe('Unknown date');
    expect(formatEntryDate(null)).toBe('Unknown date');
  });

  it('reads API and unknown errors', () => {
    expect(parseApiError({ error: 'Nope' }, 'fallback')).toBe('Nope');
    expect(parseApiError({}, 'fallback')).toBe('fallback');
    expect(getErrorMessage(new Error('boom'), 'fallback')).toBe('boom');
    expect(getErrorMessage('nope', 'fallback')).toBe('nope');
  });
});
