import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Boxes, Building2, Loader2, User } from 'lucide-react';
import './index.css';
import { AuthProvider } from './lib/auth';
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute';
import LandingPage from './pages/LandingPage';
import InfoPage from './pages/InfoPage';
import AdminPage from './pages/AdminPage';
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage } from './pages/AuthPages';
import {
  DashboardHome, DashboardLayout, LibraryPage, ProjectsPage, SettingsPage, TemplatesPage, VideosPage,
} from './pages/Dashboard';

const EditorPage = lazy(() => import('./pages/EditorPage'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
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
              <Route path="characters" element={<LibraryPage table="characters" title="My Characters" icon={User} note="Character import is available inside the 3D Editor." />} />
              <Route path="environments" element={<LibraryPage table="environments" title="My Environments" icon={Building2} note="Environment presets are available inside the 3D Editor." />} />
              <Route path="assets" element={<LibraryPage table="project_assets" title="My Assets" icon={Boxes} note="GLB/GLTF import is available inside the 3D Editor." />} />
              <Route path="templates" element={<TemplatesPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="admin" element={<AdminPage />} />
            </Route>
          </Route>
          <Route path="/:slug" element={<InfoPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
