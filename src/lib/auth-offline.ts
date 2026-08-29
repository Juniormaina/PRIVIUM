import type { Session, User } from '@supabase/supabase-js';

const MOCK_SESSION_KEY = 'blockacre_mock_session';

export function isBackendUnavailable(error: unknown): boolean {
  if (!error) return false;

  const message =
    error instanceof Error
      ? error.message
      : String((error as { message?: string }).message ?? error);

  if (
    /failed to fetch|networkerror|name not resolved|nxdomain|load failed|network request failed|err_name_not_resolved|could not resolve|fetch/i.test(
      message,
    )
  ) {
    return true;
  }

  const status = (error as { status?: number }).status;
  return status === 0 || status === 502 || status === 503 || status === 504;
}

export function createMockEmailUser(email: string, fullName?: string): User {
  return {
    id: 'mock-' + crypto.randomUUID(),
    email,
    aud: 'authenticated',
    role: 'authenticated',
    email_confirmed_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    app_metadata: {},
    user_metadata: { full_name: fullName || email.split('@')[0] },
  };
}

export function createMockSession(user: User): Session {
  return {
    access_token: 'mock-access-token',
    token_type: 'bearer',
    expires_in: 3600,
    refresh_token: 'mock-refresh-token',
    user,
  };
}

export function persistMockSession(session: Session): void {
  localStorage.setItem(MOCK_SESSION_KEY, JSON.stringify(session));
}

export function clearMockSession(): void {
  localStorage.removeItem(MOCK_SESSION_KEY);
}

export function readMockSession(): Session | null {
  const raw = localStorage.getItem(MOCK_SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Session;
  } catch {
    clearMockSession();
    return null;
  }
}
