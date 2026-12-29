import { View, Text, StyleSheet, TextInput, Button, Alert } from 'react-native';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { supabase } from '../lib/supabase';
import { isValidEmail, isValidPassword, MIN_PASSWORD_LENGTH } from '../lib/journal';

const AuthScreen: React.FC = () => {
  const router = useRouter();
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const validateForm = (): boolean => {
    if (!isValidEmail(email)) {
      setFormError('Enter a valid email address.');
      return false;
    }
    if (!isValidPassword(password)) {
      setFormError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return false;
    }
    setFormError(null);
    return true;
  };

  const handleLogin = async () => {
    if (!validateForm()) {
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      Alert.alert('Error', error.message);
    } else {
      router.replace('/(tabs)/home');
    }
    setLoading(false);
  };

  const handleSignUp = async () => {
    if (!validateForm()) {
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });
    if (error) {
      Alert.alert('Error', error.message);
    } else if (data.session) {
      router.replace('/(tabs)/home');
    } else {
      Alert.alert('Check your email', 'Please confirm your account using the link we sent.');
    }
    setLoading(false);
  };

  const handleGoogleLogin = () => {
    Alert.alert('Google login not implemented yet.');
  };

  const handleAppleLogin = () => {
    Alert.alert('Apple login not implemented yet.');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title} accessibilityRole="header">
        Welcome
      </Text>
      <TextInput
        style={styles.input}
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        accessibilityLabel="Email"
      />
      <TextInput
        style={styles.input}
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="password"
        textContentType="password"
        accessibilityLabel="Password"
      />
      {formError ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {formError}
        </Text>
      ) : null}
      <Button
        title={loading ? 'Loading...' : 'Login'}
        onPress={handleLogin}
        disabled={loading}
        accessibilityLabel="Login"
      />
      <Button
        title={loading ? 'Loading...' : 'Sign Up'}
        onPress={handleSignUp}
        disabled={loading}
        accessibilityLabel="Sign up"
      />
      <View style={styles.socialContainer}>
        <Button title="Sign in with Google" onPress={handleGoogleLogin} accessibilityLabel="Sign in with Google" />
        <Button title="Sign in with Apple" onPress={handleAppleLogin} accessibilityLabel="Sign in with Apple" />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20,
  },
  input: {
    height: 44,
    borderColor: 'gray',
    borderWidth: 1,
    marginBottom: 12,
    paddingHorizontal: 8,
  },
  error: {
    color: '#b00020',
    marginBottom: 12,
  },
  socialContainer: {
    marginTop: 20,
  },
});

export default AuthScreen;
