import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let supabaseClient: SupabaseClient<Database> | undefined;

export function getSupabaseConfig(): { url: string; anonKey: string } {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) {
    throw new Error(
      'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY. Copy .env.example to .env and add your Supabase project values.'
    );
  }

  return { url, anonKey };
}

export const getSupabase = (): SupabaseClient<Database> => {
  if (supabaseClient) {
    return supabaseClient;
  }

  const { url, anonKey } = getSupabaseConfig();

  supabaseClient = createClient<Database>(url, anonKey, {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });

  return supabaseClient;
};

export const supabase: SupabaseClient<Database> = new Proxy({} as SupabaseClient<Database>, {
  get(_target, property, receiver) {
    const client = getSupabase();
    const value = Reflect.get(client, property, receiver);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});

export type Database = {
  public: {
    Tables: {
      entries: {
        Row: {
          id: number;
          user_id: string;
          date: string;
          raw_text: string | null;
          raw_json: Record<string, unknown> | null;
          polished_html: string | null;
          created_at: string;
        };
        Insert: {
          id?: number;
          user_id: string;
          date?: string;
          raw_text?: string | null;
          raw_json?: Record<string, unknown> | null;
          polished_html?: string | null;
          created_at?: string;
        };
        Update: {
          id?: number;
          user_id?: string;
          date?: string;
          raw_text?: string | null;
          raw_json?: Record<string, unknown> | null;
          polished_html?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      photos: {
        Row: {
          id: number;
          entry_id: number;
          user_id: string;
          storage_path: string;
          caption: string | null;
          created_at: string;
        };
        Insert: {
          id?: number;
          entry_id: number;
          user_id: string;
          storage_path: string;
          caption?: string | null;
          created_at?: string;
        };
        Update: {
          id?: number;
          entry_id?: number;
          user_id?: string;
          storage_path?: string;
          caption?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
};
