import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured, onSupabaseConfigChange } from './supabase';
import { ADMIN_EMAIL, isAdminUnlocked } from './credits';

function makeLocalAdminUser(): User {
  return {
    id: 'admin-local',
    app_metadata: { role: 'admin' },
    user_metadata: { display_name: 'Admin', role: 'admin' },
    aud: 'authenticated',
    created_at: new Date().toISOString(),
    email: ADMIN_EMAIL,
  } as User;
}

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
      setState({
        user: isAdminUnlocked() ? makeLocalAdminUser() : null,
        session: null,
        loading: false,
        recovering: false,
      });
      return;
    }
    setState((s) => ({ ...s, loading: true }));
    supabase.auth.getSession().then(({ data }) =>
      setState((s) => ({
        ...s,
        session: data.session,
        user: data.session?.user ?? (isAdminUnlocked() ? makeLocalAdminUser() : null),
        loading: false,
      })));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) =>
      setState({
        session,
        user: session?.user ?? (isAdminUnlocked() ? makeLocalAdminUser() : null),
        loading: false,
        recovering: event === 'PASSWORD_RECOVERY',
      }));
    return () => sub.subscription.unsubscribe();
  }, [configEpoch]);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
