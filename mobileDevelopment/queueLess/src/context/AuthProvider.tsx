import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { ActivityIndicator, View } from 'react-native';
import { clearLegacyAnonymousSession, isCloudConfigured, signOut, subscribeToAuth } from '../services/supabaseService';
const AuthContext = createContext<{ session: Session | null; logout: () => Promise<void> } | null>(null);
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    if (!isCloudConfigured()) { setLoading(false); return () => { alive = false; }; }
    const unsubscribe = subscribeToAuth((next) => { if (alive) { setSession(next); setLoading(false); } });
    setLoading(false);
    clearLegacyAnonymousSession().catch(() => {});
    return () => { alive = false; unsubscribe(); };
  }, []);
  const logout = async () => {
    try { await signOut(); } finally { setSession(null); }
  };
  if (loading) return <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color="#1C5B4D" /></View>;
  return <AuthContext.Provider value={{ session, logout }}>{children}</AuthContext.Provider>;
}
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}




