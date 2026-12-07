import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { isCloudConfigured, signIn, signUp } from '../../../services/supabaseService';
import { toAppError } from '../../../errors/AppError';

const green = '#1C5B4D';
function authErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : toAppError(error, 'NETWORK').userMessage;
  if (/failed to fetch|fetch failed|network request failed|networkerror/i.test(message)) {
    return 'Could not reach Supabase. Check your internet connection and Supabase URL/key in .env.';
  }
  return message;
}
export default function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const submit = async () => {
    setMessage('');
    const cleanEmail = email.trim().toLowerCase();
    if (mode === 'signup' && name.trim().length < 2) return setMessage('Enter your name (at least 2 characters).');
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) return setMessage('Enter a valid email address.');
    if (password.length < 8) return setMessage('Password must be at least 8 characters.');
    setBusy(true);
    try {
      if (mode === 'signup') {
        const data = await signUp(cleanEmail, password, name);
        if (!data.session) setMessage('Check your email to confirm your account, then log in.');
      } else await signIn(cleanEmail, password);
    } catch (error) {
      setMessage(authErrorMessage(error));
    } finally { setBusy(false); }
  };
  return (
    <KeyboardAvoidingView style={s.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={s.logo}><Ionicons name="time-outline" size={34} color="#fff" /></View>
        <Text style={s.eyebrow}>QUEUELESS</Text>
        <Text style={s.title}>{mode === 'login' ? 'Welcome back' : 'Create your account'}</Text>
        <Text style={s.subtitle}>{mode === 'login' ? 'Sign in to sync your visits and preferences.' : 'Your account keeps your data synced across devices.'}</Text>
        {!isCloudConfigured() && <Text style={s.error}>Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.</Text>}
        {mode === 'signup' && <TextInput style={s.input} placeholder="Full name" placeholderTextColor="#89958E" value={name} onChangeText={setName} autoCapitalize="words" autoComplete="name" returnKeyType="next" />}
        <TextInput style={s.input} placeholder="Email address" placeholderTextColor="#89958E" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" returnKeyType="next" />
        <TextInput style={s.input} placeholder="Password (8 characters minimum)" placeholderTextColor="#89958E" value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'login' ? 'current-password' : 'new-password'} onSubmitEditing={submit} />
        {!!message && <Text accessibilityRole="alert" style={s.message}>{message}</Text>}
        <Pressable accessibilityRole="button" onPress={submit} disabled={busy || !isCloudConfigured()} style={[s.button, (busy || !isCloudConfigured()) && s.disabled]}>
          {busy ? <ActivityIndicator color="white" /> : <Text style={s.buttonText}>{mode === 'login' ? 'Log in' : 'Create account'}</Text>}
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => { setMessage(''); setMode(mode === 'login' ? 'signup' : 'login'); }} style={s.switch}>
          <Text style={s.switchText}>{mode === 'login' ? "New to QueueLess?  " : 'Already have an account?  '}<Text style={s.link}>{mode === 'login' ? 'Sign up' : 'Log in'}</Text></Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
const s = StyleSheet.create({ page: { flex: 1, backgroundColor: '#FFFDF8' }, content: { flexGrow: 1, justifyContent: 'center', padding: 28 }, logo: { width: 62, height: 62, borderRadius: 20, backgroundColor: green, alignItems: 'center', justifyContent: 'center', marginBottom: 20 }, eyebrow: { color: green, fontWeight: '800', letterSpacing: 2, fontSize: 12 }, title: { color: '#26352F', fontSize: 30, fontWeight: '800', marginTop: 10 }, subtitle: { color: '#748079', fontSize: 15, lineHeight: 22, marginTop: 8, marginBottom: 28 }, input: { height: 54, borderWidth: 1, borderColor: '#E1E7DF', backgroundColor: '#fff', borderRadius: 15, paddingHorizontal: 16, color: '#26352F', fontSize: 15, marginBottom: 12 }, button: { minHeight: 54, borderRadius: 15, backgroundColor: green, alignItems: 'center', justifyContent: 'center', marginTop: 8 }, disabled: { opacity: 0.55 }, buttonText: { color: '#fff', fontWeight: '700', fontSize: 16 }, message: { color: '#9B493F', fontSize: 13, lineHeight: 19, marginVertical: 8 }, error: { color: '#9B493F', backgroundColor: '#FBEDEA', padding: 12, borderRadius: 12, marginBottom: 12, lineHeight: 19 }, switch: { paddingVertical: 22, alignItems: 'center' }, switchText: { color: '#64736B', fontSize: 14 }, link: { color: green, fontWeight: '800' } });



