import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { isSupabaseConfigured } from '../lib/supabase';
import { isAdminUnlocked } from '../lib/credits';
import { Loader2 } from 'lucide-react';

export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (isAdminUnlocked()) return <Outlet />;
  if (!isSupabaseConfigured) return <Navigate to="/login" replace />;
  if (loading) {
    return <div className="grid min-h-screen place-items-center"><Loader2 className="animate-spin text-accent-soft" /></div>;
  }
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/app" replace />;
  return <Outlet />;
}
