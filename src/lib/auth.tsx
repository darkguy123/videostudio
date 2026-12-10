import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured, onSupabaseConfigChange } from './supabase';

interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  recovering: boolean;
}

const AuthContext = createContext<AuthState>({ user: null, session: null, loading: true, recovering: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [configEpoch, setConfigEpoch] = useState(0);
  const [state, setState] = useState<AuthState>({
    user: null, session: null, loading: isSupabaseConfigured, recovering: false,
  });

  useEffect(() => onSupabaseConfigChange(() => setConfigEpoch((n) => n + 1)), []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setState({ user: null, session: null, loading: false, recovering: false });
      return;
    }
    setState((s) => ({ ...s, loading: true }));
    supabase.auth.getSession().then(({ data }) =>
      setState((s) => ({ ...s, session: data.session, user: data.session?.user ?? null, loading: false })));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) =>
      setState({ session, user: session?.user ?? null, loading: false, recovering: event === 'PASSWORD_RECOVERY' }));
    return () => sub.subscription.unsubscribe();
  }, [configEpoch]);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
