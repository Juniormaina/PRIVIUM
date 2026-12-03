import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom';
import { AppProviders } from './providers/app-providers';
import { ProtectedRoute } from './components/guards/protected-route';
import { GuestRoute } from './components/guards/guest-route';
import { OrganizationProvider } from './providers/organization-provider';

// Lazy load pages for better performance
import { lazy, Suspense, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

const LandingPage = lazy(() => import('./pages/landing'));
const LoginPage = lazy(() => import('./pages/login'));
const SignupPage = lazy(() => import('./pages/signup'));
const ForgotPasswordPage = lazy(() => import('./pages/forgot-password'));
const UpdatePasswordPage = lazy(() => import('./pages/update-password'));
const DashboardPage = lazy(() => import('./pages/dashboard'));
const TreasuryPage = lazy(() => import('./pages/treasury'));
const SettingsPage = lazy(() => import('./pages/settings'));
const AIAssistantPage = lazy(() => import('./pages/ai-assistant'));
const PropertyDetailPage = lazy(() => import('./pages/property'));
const NotFoundPage = lazy(() => import('./pages/not-found'));
const DeveloperWorkspacePage = lazy(() => import('./pages/developer'));
const PayrollPage = lazy(() => import('./pages/payroll'));
const OrganizationPage = lazy(() => import('./pages/organization'));
const AdminPage = lazy(() => import('./pages/admin'));

function PageLoader() {
  return (
    <div className="flex h-screen items-center justify-center bg-surface-50 dark:bg-surface-950">
      <div className="flex flex-col items-center gap-4">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-privium-500 border-t-transparent" />
        <p className="text-sm text-surface-500">Loading...</p>
      </div>
    </div>
  );
}

function KeyboardShortcuts() {
  const navigate = useNavigate();

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // Don't trigger shortcuts when typing in inputs
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable) {
      return;
    }

    // ⌘K or Ctrl+K — Command palette (navigate to AI assistant)
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      navigate('/ai-assistant');
      return;
    }

    // ⌘D or Ctrl+D — Dashboard
    if ((e.metaKey || e.ctrlKey) && e.key === 'd') {
      e.preventDefault();
      navigate('/dashboard');
      return;
    }

    // ⌘T or Ctrl+T — Portfolio
    if ((e.metaKey || e.ctrlKey) && e.key === 't') {
      e.preventDefault();
      navigate('/treasury');
      return;
    }

    // ⌘,  — Settings
    if ((e.metaKey || e.ctrlKey) && e.key === ',') {
      e.preventDefault();
      navigate('/settings');
      return;
    }

    // ? — Agentic escrow assistant
    if (e.key === '?' && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      navigate('/ai-assistant');
      return;
    }
  }, [navigate]);

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  return null;
}

export default function App() {
  return (
    <AppProviders>
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <OrganizationProvider>
            <KeyboardShortcuts />
            <Routes>
              {/* Public routes */}
              <Route path="/" element={<LandingPage />} />
              <Route
                path="/login"
                element={
                  <GuestRoute>
                    <LoginPage />
                  </GuestRoute>
                }
              />
              <Route
                path="/signup"
                element={
                  <GuestRoute>
                    <SignupPage />
                  </GuestRoute>
                }
              />
              <Route
                path="/forgot-password"
                element={
                  <GuestRoute>
                    <ForgotPasswordPage />
                  </GuestRoute>
                }
              />
              <Route path="/update-password" element={<UpdatePasswordPage />} />

              {/* Protected routes */}
              {/* PRIVIUM developer workspace: escrow releases -> treasury -> contractor payroll */}
              <Route
                path="/developer"
                element={
                  <ProtectedRoute>
                    <DeveloperWorkspacePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/developer/payroll"
                element={
                  <ProtectedRoute>
                    <PayrollPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/developer/team"
                element={
                  <ProtectedRoute>
                    <OrganizationPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/developer/admin"
                element={
                  <ProtectedRoute>
                    <AdminPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/treasury"
                element={
                  <ProtectedRoute>
                    <TreasuryPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/payroll" element={<Navigate to="/dashboard" replace />} />
              <Route path="/organization" element={<Navigate to="/dashboard" replace />} />
              <Route path="/admin" element={<Navigate to="/dashboard" replace />} />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/ai-assistant"
                element={
                  <ProtectedRoute>
                    <AIAssistantPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/properties/:id"
                element={
                  <ProtectedRoute>
                    <PropertyDetailPage />
                  </ProtectedRoute>
                }
              />

              {/* 404 */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </OrganizationProvider>
        </Suspense>
      </BrowserRouter>
    </AppProviders>
  );
}