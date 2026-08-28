import { type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../providers/auth-provider';

interface GuestRouteProps {
  children: ReactNode;
}

export function postAuthPath(from: unknown): string {
  if (
    from &&
    typeof from === 'object' &&
    'pathname' in from &&
    typeof (from as { pathname: string }).pathname === 'string'
  ) {
    const path = (from as { pathname: string }).pathname;
    if (path.startsWith('/') && path !== '/login' && path !== '/signup') {
      return `${path}${(from as { search?: string }).search ?? ''}${(from as { hash?: string }).hash ?? ''}`;
    }
  }
  return '/dashboard';
}

export function GuestRoute({ children }: GuestRouteProps) {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-surface-950">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-privium-500 border-t-transparent" />
          <p className="text-sm text-surface-500">Loading...</p>
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to={postAuthPath(location.state?.from)} replace />;
  }

  return <>{children}</>;
}
