jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// Assign through an alias so react-native-dotenv does not rewrite process.env.*
// left-hand sides when CI injects EXPO_PUBLIC_* values.
const runtimeEnv = process.env;

if (!runtimeEnv.EXPO_PUBLIC_SUPABASE_URL) {
  runtimeEnv.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
}
if (!runtimeEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY) {
  runtimeEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
}
if (!runtimeEnv.EXPO_PUBLIC_API_URL) {
  runtimeEnv.EXPO_PUBLIC_API_URL = 'http://localhost:3000';
}
