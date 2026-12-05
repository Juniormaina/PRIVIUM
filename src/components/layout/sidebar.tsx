import { useEffect, useRef, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { cn } from '../../lib/utils';
import {
  Wallet,
  Building2,
  Settings,
  ChevronLeft,
  ChevronRight,
  LogOut,
  X,
  Bot,
  HardHat,
  Users,
  Banknote,
} from 'lucide-react';
import { useOrganization } from '../../providers/organization-provider';
import { useAuth } from '../../providers/auth-provider';
import { Avatar } from '../ui/avatar';

interface NavItem {
  label: string;
  href: string;
  icon: ReactNode;
  badge?: string | number;
  /** Only active on an exact path match (for section roots like /developer). */
  exact?: boolean;
}

const mainNavItems: NavItem[] = [
  { label: 'Listings', href: '/dashboard', icon: <Building2 className="h-5 w-5" /> },
  { label: 'Portfolio', href: '/treasury', icon: <Wallet className="h-5 w-5" /> },
  { label: 'Escrow help', href: '/ai-assistant', icon: <Bot className="h-5 w-5" /> },
  { label: 'Settings', href: '/settings', icon: <Settings className="h-5 w-5" /> },
];

/** PRIVIUM developer workspace: shown once the user belongs to an organization. */
const developerNavItems: NavItem[] = [
  { label: 'Workspace', href: '/developer', icon: <HardHat className="h-5 w-5" />, exact: true },
  { label: 'Contractor payroll', href: '/developer/payroll', icon: <Banknote className="h-5 w-5" /> },
  { label: 'Team', href: '/developer/team', icon: <Users className="h-5 w-5" /> },
];

const developerInviteItem: NavItem = {
  label: 'For developers',
  href: '/developer',
  icon: <HardHat className="h-5 w-5" />,
};

interface SidebarProps {
  isMobileOpen: boolean;
  onMobileClose: () => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

export function Sidebar({ isMobileOpen, onMobileClose, collapsed: desktopCollapsed, onToggleCollapsed }: SidebarProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const { profile, signOut } = useAuth();
  const { organizations } = useOrganization();
  const location = useLocation();

  const NavItemComponent = ({ item, collapsed: isCollapsed }: { item: NavItem; collapsed: boolean }) => {
    const isActive =
      location.pathname === item.href || (!item.exact && location.pathname.startsWith(item.href + '/'));

    return (
      <NavLink
        to={item.href}
        onClick={onMobileClose}
        className={cn(
          'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150',
          'hover:bg-surface-800/60 hover:text-surface-100',
          isActive
            ? 'bg-privium-500/10 text-privium-400 border border-privium-500/20'
            : 'text-surface-400 border border-transparent',
          isCollapsed && 'justify-center px-2'
        )}
        aria-current={isActive ? 'page' : undefined}
      >
        <span className={cn('flex-shrink-0', isActive ? 'text-privium-400' : 'text-surface-400 group-hover:text-surface-100')}>
          {item.icon}
        </span>
        {!isCollapsed && (
          <>
            <span className="flex-1 truncate">{item.label}</span>
            {item.badge && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-privium-500/20 px-1.5 text-[10px] font-medium text-privium-400">
                {item.badge}
              </span>
            )}
          </>
        )}
      </NavLink>
    );
  };

  // Mobile drawer: Escape closes, focus moves in, page behind does not scroll.
  useEffect(() => {
    if (!isMobileOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onMobileClose();
      if (e.key === 'Tab' && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [isMobileOpen, onMobileClose]);

  const renderContent = (collapsed: boolean, mobile: boolean) => (
    <div className="flex h-full flex-col">
      {/* Logo */}
      <div className={cn('flex h-16 items-center justify-between border-b border-surface-800 px-4', collapsed && 'justify-center')}>
        <div className="flex items-center gap-3">
          <Building2 className="h-8 w-8 text-privium-500" aria-hidden="true" />
          {!collapsed && (
            <div className="flex flex-col">
              <span className="text-sm font-semibold text-surface-100">BlockAcre</span>
              <span className="text-[10px] text-surface-500">Fractional Real Estate</span>
            </div>
          )}
        </div>
        {mobile && (
          <button
            ref={closeButtonRef}
            onClick={onMobileClose}
            className="rounded-lg p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 transition-colors"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav aria-label="Main" className="flex-1 overflow-y-auto p-3 space-y-1">
        {mainNavItems.map((item) => (
          <NavItemComponent key={item.href} item={item} collapsed={collapsed} />
        ))}

        <div className="my-3 border-t border-surface-800" />
        {organizations.length > 0 ? (
          <>
            {!collapsed && (
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-surface-500">
                Developer · PRIVIUM
              </p>
            )}
            {developerNavItems.map((item) => (
              <NavItemComponent key={item.href} item={item} collapsed={collapsed} />
            ))}
          </>
        ) : (
          <NavItemComponent item={developerInviteItem} collapsed={collapsed} />
        )}
      </nav>

      {/* User Section */}
      <div className={cn('border-t border-surface-800 p-3', collapsed && 'flex flex-col items-center gap-2')}>
        {!collapsed ? (
          <div className="flex items-center gap-3 rounded-lg px-3 py-2">
            <Avatar name={profile?.full_name || profile?.email || 'User'} size="sm" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-surface-200 truncate">
                {profile?.full_name || profile?.email || 'User'}
              </p>
              <p className="text-xs text-surface-500 truncate">
                {profile?.email || ''}
              </p>
            </div>
            <button
              onClick={signOut}
              className="rounded-lg p-1.5 text-surface-400 hover:text-surface-200 hover:bg-surface-800 transition-colors"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={signOut}
            className="rounded-lg p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 transition-colors"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-5 w-5" />
          </button>
        )}

        {/* Collapse toggle (desktop only) */}
        {!mobile && (
        <button
          onClick={onToggleCollapsed}
          className={cn(
            'mt-2 flex items-center justify-center rounded-lg p-1.5 text-surface-500 hover:text-surface-300 hover:bg-surface-800 transition-colors',
            collapsed && 'w-full'
          )}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        aria-label="Sidebar"
        className={cn(
          'hidden lg:flex flex-col fixed left-0 top-0 h-full z-30',
          'bg-surface-950 border-r border-surface-800',
          'transition-[width] duration-200 ease-out',
          desktopCollapsed ? 'w-[68px]' : 'w-60'
        )}
      >
        {renderContent(desktopCollapsed, false)}
      </aside>

      {/* Mobile drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={onMobileClose} aria-hidden="true" />
          <aside
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="fixed left-0 top-0 z-50 h-full w-72 max-w-[85vw] bg-surface-950 border-r border-surface-800 shadow-2xl"
          >
            {renderContent(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
