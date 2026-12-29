import { getSupabaseConfig } from '../supabase';

const runtimeEnv = process.env;

describe('getSupabaseConfig', () => {
  const originalUrl = runtimeEnv.EXPO_PUBLIC_SUPABASE_URL;
  const originalKey = runtimeEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  afterEach(() => {
    runtimeEnv.EXPO_PUBLIC_SUPABASE_URL = originalUrl;
    runtimeEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY = originalKey;
  });

  it('returns trimmed public Supabase values', () => {
    runtimeEnv.EXPO_PUBLIC_SUPABASE_URL = ' https://example.supabase.co ';
    runtimeEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY = ' anon-key ';
    expect(getSupabaseConfig()).toEqual({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
    });
  });

  it('throws when public Supabase values are missing', () => {
    delete runtimeEnv.EXPO_PUBLIC_SUPABASE_URL;
    delete runtimeEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    expect(() => getSupabaseConfig()).toThrow(/EXPO_PUBLIC_SUPABASE_URL/);
  });
});
