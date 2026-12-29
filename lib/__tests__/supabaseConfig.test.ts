import { getSupabaseConfig } from '../supabase';

describe('getSupabaseConfig', () => {
  const originalUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const originalKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  afterEach(() => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = originalUrl;
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = originalKey;
  });

  it('returns trimmed public Supabase values', () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = ' https://example.supabase.co ';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = ' anon-key ';
    expect(getSupabaseConfig()).toEqual({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
    });
  });

  it('throws when public Supabase values are missing', () => {
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    expect(() => getSupabaseConfig()).toThrow(/EXPO_PUBLIC_SUPABASE_URL/);
  });
});
