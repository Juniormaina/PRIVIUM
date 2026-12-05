import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Sidebar } from './sidebar';
import { Header } from './header';
import { cn } from '../../lib/utils';

interface AppShellProps {
  children: ReactNode;
  title?: string;
}

const COLLAPSE_KEY = 'blockacre-sidebar-collapsed';

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === '1';
  } catch {
    return false;
  }
}

export function AppShell({ children, title }: AppShellProps) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const location = useLocation();

  // Close the mobile drawer whenever the route changes.
  useEffect(() => {
    setMobileSidebarOpen(false);
  }, [location.pathname]);

  const closeMobile = useCallback(() => setMobileSidebarOpen(false), []);
  const toggleCollapsed = useCallback(() => {
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
      } catch {
        /* storage unavailable */
      }
      return !c;
    });
  }, []);

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Sidebar
        isMobileOpen={mobileSidebarOpen}
        onMobileClose={closeMobile}
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
      />

      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col transition-[padding] duration-200 ease-out',
          collapsed ? 'lg:pl-[68px]' : 'lg:pl-60',
        )}
      >
        <Header onMenuClick={() => setMobileSidebarOpen(true)} title={title} menuOpen={mobileSidebarOpen} />

        <main id="main" tabIndex={-1} className="flex-1 overflow-y-auto bg-muted outline-none">
          <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
