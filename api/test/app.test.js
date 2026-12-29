const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../createApp');
const { createMemorySupabase, createMockOpenAI } = require('./helpers');

const owner = { id: 'user-1' };
const other = { id: 'user-2' };

describe('journal API', () => {
  let app;
  let supabase;

  before(async () => {
    supabase = createMemorySupabase({
      usersByToken: {
        'token-owner': owner,
        'token-other': other,
      },
      entries: [
        {
          id: '1',
          user_id: 'user-1',
          date: '2026-12-03',
          raw_text: 'Owner entry',
          polished_html: null,
          photos: [],
        },
        {
          id: '2',
          user_id: 'user-1',
          date: '2026-12-02',
          raw_text: 'Older owner entry',
          polished_html: null,
          photos: [],
        },
        {
          id: '3',
          user_id: 'user-2',
          date: '2026-12-03',
          raw_text: 'Other user entry',
          polished_html: null,
          photos: [],
        },
      ],
    });

    app = await createApp({
      supabase,
      openai: createMockOpenAI('<article><p>Polished</p><script>alert(1)</script></article>'),
      logger: false,
      allowedOrigin: 'http://localhost:8081',
    });
    await app.ready();
  });

  after(async () => {
    await app.close();
  });

  it('rejects unauthenticated entry listing', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/entries' });
    assert.equal(response.statusCode, 401);
  });

  it('lists only the authenticated user entries', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/entries?limit=20',
      headers: { authorization: 'Bearer token-owner' },
    });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.entries.length, 2);
    assert.deepEqual(
      body.entries.map((entry) => entry.id),
      ['1', '2']
    );
    assert.equal(body.nextCursor, null);
  });

  it('rejects invalid pagination input', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/entries?limit=500',
      headers: { authorization: 'Bearer token-owner' },
    });
    assert.equal(response.statusCode, 400);
  });

  it('does not polish another user entry', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/entries/3/polish',
      headers: { authorization: 'Bearer token-owner' },
    });
    assert.equal(response.statusCode, 404);
  });

  it('polishes an owned entry and strips script tags', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/entries/1/polish',
      headers: { authorization: 'Bearer token-owner' },
    });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.polished_html.includes('<script>'), false);
    assert.match(body.polished_html, /Polished/);
  });

  it('deletes only an owned entry', async () => {
    const forbidden = await app.inject({
      method: 'DELETE',
      url: '/api/entries/3',
      headers: { authorization: 'Bearer token-owner' },
    });
    assert.equal(forbidden.statusCode, 404);

    const allowed = await app.inject({
      method: 'DELETE',
      url: '/api/entries/2',
      headers: { authorization: 'Bearer token-owner' },
    });
    assert.equal(allowed.statusCode, 200);
    assert.equal(
      supabase._state.entries.some((entry) => entry.id === '2'),
      false
    );
  });
});
