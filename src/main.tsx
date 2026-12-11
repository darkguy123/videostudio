import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import './index.css';
import { AuthProvider } from './lib/auth';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { useEditorStore } from './lib/editorStore';
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute';
import LandingPage from './pages/LandingPage';
import InfoPage from './pages/InfoPage';
import AdminPage from './pages/AdminPage';
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage } from './pages/AuthPages';
import {
  BillingPage, DashboardHome, DashboardLayout, ProjectsPage, SettingsPage, TemplatesPage, VideosPage,
} from './pages/Dashboard';

const EditorPage = lazy(() => import('./pages/EditorPage'));
const CharacterStudioPage = lazy(() => import('./pages/CharacterStudioPage'));
const AssetLibraryPage = lazy(() => import('./pages/AssetLibraryPage'));
const SceneManagerPage = lazy(() => import('./pages/SceneManagerPage'));
const AnimationStudioPage = lazy(() => import('./pages/AnimationStudioPage'));
const VoiceStudioPage = lazy(() => import('./pages/VoiceStudioPage'));
const SoundStudioPage = lazy(() => import('./pages/SoundStudioPage'));
const ExportManagerPage = lazy(() => import('./pages/ExportManagerPage'));

function EditorRedirect() {
  const projectId = useEditorStore((s) => s.projectId);
  return <Navigate to={projectId ? `/app/project/${projectId}` : '/app/projects'} replace />;
}

const LazyWrap = ({ children }: { children: React.ReactNode }) => (
  <Suspense fallback={<div className="grid h-64 place-items-center"><Loader2 className="animate-spin text-accent-soft" /></div>}>
    {children}
  </Suspense>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/admin" element={<AdminPage standalone />} />
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          </Route>
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route element={<ProtectedRoute />}>
            <Route
              path="/app/project/:id"
              element={
                <Suspense fallback={<div className="grid h-screen place-items-center bg-navy-950"><Loader2 className="animate-spin text-accent-soft" /></div>}>
                  <EditorPage />
                </Suspense>
              }
            />
            <Route path="/app" element={<DashboardLayout />}>
              <Route index element={<DashboardHome />} />
              <Route path="projects" element={<ProjectsPage />} />
              <Route path="videos" element={<VideosPage />} />
              <Route path="characters" element={<LazyWrap><CharacterStudioPage /></LazyWrap>} />
              <Route path="assets" element={<LazyWrap><AssetLibraryPage /></LazyWrap>} />
              <Route path="scenes" element={<LazyWrap><SceneManagerPage /></LazyWrap>} />
              <Route path="animations" element={<LazyWrap><AnimationStudioPage /></LazyWrap>} />
              <Route path="voice" element={<LazyWrap><VoiceStudioPage /></LazyWrap>} />
              <Route path="sound" element={<LazyWrap><SoundStudioPage /></LazyWrap>} />
              <Route path="editor" element={<EditorRedirect />} />
              <Route path="export" element={<LazyWrap><ExportManagerPage /></LazyWrap>} />
              <Route path="templates" element={<TemplatesPage />} />
              <Route path="billing" element={<BillingPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="admin" element={<AdminPage />} />
            </Route>
          </Route>
          <Route path="/:slug" element={<InfoPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
    </AppErrorBoundary>
  </StrictMode>,
);
