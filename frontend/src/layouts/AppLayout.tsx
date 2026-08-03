import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  NAV_ITEMS,
  getNavItemForPath,
  navItemMatchesPath,
} from '@/config/navigation';
import { useDataQualityV2 } from '@/hooks/useExecutiveAnswer';

const EXPANDED_WIDTH = 256;
const COLLAPSED_WIDTH = 72;
const TOP_BAR_HEIGHT = 64;
const SIDEBAR_STORAGE_KEY = 'atlas-sidebar-collapsed';
const LEGACY_SIDEBAR_STORAGE_KEY = 'atlas:sidebar-collapsed';
const THEME_STORAGE_KEY = 'atlas-theme';

type AtlasTheme = 'light' | 'dark';

interface ShellContextValue {
  collapsed: boolean;
  mobileOpen: boolean;
  theme: AtlasTheme;
  toggleSidebar: () => void;
  closeMobile: () => void;
  openMobile: () => void;
  toggleTheme: () => void;
}

const ShellContext = createContext<ShellContextValue>({
  collapsed: false,
  mobileOpen: false,
  theme: 'light',
  toggleSidebar: () => undefined,
  closeMobile: () => undefined,
  openMobile: () => undefined,
  toggleTheme: () => undefined,
});

function useShell() {
  return useContext(ShellContext);
}

function readInitialSidebarState() {
  try {
    const stored = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (stored === 'true') return true;
    if (stored === 'false') return false;

    const legacy = localStorage.getItem(LEGACY_SIDEBAR_STORAGE_KEY);
    if (legacy === 'true' || legacy === 'false') {
      const migrated = legacy === 'true';
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(migrated));
      return migrated;
    }
  } catch {
    // A safe responsive default is used when storage is unavailable.
  }
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(min-width: 768px) and (max-width: 1100px)').matches
  );
}

function readInitialTheme(): AtlasTheme {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark'
      ? 'dark'
      : 'light';
  } catch {
    return 'light';
  }
}

function DatasetContext() {
  const dataQuality = useDataQualityV2();

  if (!dataQuality.data) {
    return (
      <div className="space-y-2 px-5 py-4" aria-label="Loading dataset context">
        <div className="h-2 w-32 animate-pulse rounded bg-black/10" />
        <div className="h-2 w-24 animate-pulse rounded bg-black/10" />
      </div>
    );
  }

  const { rows, channels, date_range: dateRange } = dataQuality.data;
  const startYear = new Date(`${dateRange.start}T00:00:00`).getFullYear();
  const endYear = new Date(`${dateRange.end}T00:00:00`).getFullYear();

  return (
    <div className="px-5 py-4 text-xs leading-5 text-[var(--atlas-muted-text)]">
      <p className="tabular-nums">
        {rows.toLocaleString('en-IN')} channel-day records
      </p>
      <p>{channels.length} channels</p>
      <p>
        {startYear}–{endYear}
      </p>
    </div>
  );
}

function SidebarNavigation() {
  const {
    collapsed,
    mobileOpen,
    toggleSidebar,
    closeMobile,
  } = useShell();
  const location = useLocation();
  const executiveRoute =
    NAV_ITEMS.find((item) => item.id === 'executive-answer')?.route ??
    '/executive';

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-40 bg-black/30 md:hidden"
          onClick={closeMobile}
        />
      )}
      <aside
        id="primary-navigation"
        style={{ width: collapsed ? COLLAPSED_WIDTH : EXPANDED_WIDTH }}
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[var(--atlas-border)] bg-[var(--atlas-navigation)] text-[var(--atlas-text)]',
          'print:hidden',
          'transition-[width,transform] duration-200 ease-out motion-reduce:transition-none',
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
        )}
        aria-label="Primary navigation"
      >
        <div
          className={cn(
            'flex h-16 shrink-0 items-center border-b border-[var(--atlas-border)]',
            collapsed ? 'justify-center px-3' : 'justify-between px-5',
          )}
        >
          <NavLink
            to={executiveRoute}
            onClick={closeMobile}
            aria-label="Open Executive Answer"
            className="flex min-h-11 min-w-11 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-focus)]"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-[var(--atlas-accent)] text-[10px] font-bold tracking-wider text-[var(--atlas-accent-strong)]">
              A
            </span>
            {!collapsed && (
              <span className="text-[13px] font-semibold tracking-[0.24em]">
                ATLAS
              </span>
            )}
          </NavLink>
          <button
            type="button"
            onClick={closeMobile}
            aria-label="Close navigation"
            className="flex h-11 w-11 items-center justify-center text-[var(--atlas-muted-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-focus)] md:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-6">
          <ol className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const active = navItemMatchesPath(item, location.pathname);
              const Icon = item.icon;
              const navigationLink = (
                <NavLink
                  to={item.route}
                  onClick={closeMobile}
                  aria-current={active ? 'page' : undefined}
                  aria-label={collapsed ? item.accessibleLabel : undefined}
                  className={cn(
                    'group flex min-h-11 w-full items-center border-l-2 text-[12px]',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--atlas-focus)]',
                    'transition-colors duration-150 motion-reduce:transition-none',
                    collapsed
                      ? 'justify-center px-0'
                      : 'gap-3 px-3 py-2',
                    active
                      ? 'border-[var(--atlas-accent)] bg-[var(--atlas-mint-surface)] font-semibold text-[var(--atlas-accent-strong)]'
                      : 'border-transparent text-[var(--atlas-muted-text)] hover:bg-[var(--atlas-hover)] hover:text-[var(--atlas-text)]',
                  )}
                >
                  {collapsed ? (
                    <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  ) : (
                    <>
                      <span className="w-6 shrink-0 font-mono text-[10px] text-[var(--atlas-faint-text)]">
                        {item.number}
                      </span>
                      <span className="truncate">{item.title}</span>
                    </>
                  )}
                </NavLink>
              );
              return (
                <li key={item.id}>
                  {collapsed ? (
                    <Tooltip>
                      <TooltipTrigger asChild>{navigationLink}</TooltipTrigger>
                      <TooltipContent side="right">
                        {item.accessibleLabel}
                      </TooltipContent>
                    </Tooltip>
                  ) : (
                    navigationLink
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="mt-auto border-t border-[var(--atlas-border)]">
          {!collapsed && <DatasetContext />}
          <div className="hidden border-t border-[var(--atlas-border)] md:block">
            {collapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={toggleSidebar}
                    aria-label="Expand navigation"
                    aria-expanded="false"
                    aria-controls="primary-navigation"
                    className="flex min-h-12 w-full items-center justify-center text-[var(--atlas-muted-text)] hover:bg-[var(--atlas-hover)] hover:text-[var(--atlas-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--atlas-focus)]"
                  >
                    <PanelLeftOpen className="h-5 w-5" aria-hidden="true" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">Expand navigation</TooltipContent>
              </Tooltip>
            ) : (
              <button
                type="button"
                onClick={toggleSidebar}
                aria-label="Collapse navigation"
                aria-expanded="true"
                aria-controls="primary-navigation"
                className="flex min-h-12 w-full items-center gap-3 px-5 text-left text-xs font-medium text-[var(--atlas-muted-text)] hover:bg-[var(--atlas-hover)] hover:text-[var(--atlas-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--atlas-focus)]"
              >
                <PanelLeftClose className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Collapse navigation</span>
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}

function ThemeToggle() {
  const { theme, toggleTheme } = useShell();
  const dark = theme === 'dark';
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  const Icon = dark ? Sun : Moon;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={label}
          aria-pressed={dark}
          className="flex h-11 w-11 shrink-0 items-center justify-center border border-[var(--atlas-border)] text-[var(--atlas-muted-text)] hover:bg-[var(--atlas-hover)] hover:text-[var(--atlas-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-focus)]"
        >
          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}

function GlobalHeader() {
  const { collapsed, mobileOpen, openMobile } = useShell();
  const location = useLocation();
  const currentNav = getNavItemForPath(location.pathname);

  return (
    <header
      style={{
        height: TOP_BAR_HEIGHT,
        left: collapsed ? COLLAPSED_WIDTH : EXPANDED_WIDTH,
      }}
      className="fixed right-0 top-0 z-30 flex items-center border-b border-[var(--atlas-border)] bg-[var(--atlas-header)] px-4 transition-[left] duration-200 ease-out motion-reduce:transition-none max-md:!left-0 sm:px-5 md:px-8 print:hidden"
    >
      <button
        type="button"
        onClick={openMobile}
        aria-label="Open navigation"
        aria-expanded={mobileOpen}
        aria-controls="primary-navigation"
        className="mr-3 flex h-11 w-11 shrink-0 items-center justify-center text-[var(--atlas-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-focus)] md:hidden"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold uppercase tracking-[0.12em] text-[var(--atlas-text)]">
          {currentNav?.title ?? 'Project ATLAS'}
        </p>
      </div>
      <div className="ml-4 flex shrink-0 items-center gap-3">
        <p className="hidden text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--atlas-muted-text)] md:block">
          Marketing Mix Optimizer
        </p>
        <ThemeToggle />
      </div>
    </header>
  );
}

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const [collapsed, setCollapsed] = useState(readInitialSidebarState);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState<AtlasTheme>(readInitialTheme);
  const [announcement, setAnnouncement] = useState('');
  const displayCollapsed = mobileOpen ? false : collapsed;
  const sidebarWidth = displayCollapsed ? COLLAPSED_WIDTH : EXPANDED_WIDTH;

  useEffect(() => {
    const closeOnHistoryNavigation = () => setMobileOpen(false);
    window.addEventListener('popstate', closeOnHistoryNavigation);
    return () =>
      window.removeEventListener('popstate', closeOnHistoryNavigation);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // The in-memory preference remains active when storage is unavailable.
    }
  }, [theme]);

  const contextValue = useMemo<ShellContextValue>(
    () => ({
      collapsed: displayCollapsed,
      mobileOpen,
      theme,
      toggleSidebar: () => {
        setCollapsed((current) => {
          const next = !current;
          try {
            localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
          } catch {
            // The in-memory preference remains active when storage is unavailable.
          }
          setAnnouncement(next ? 'Navigation collapsed' : 'Navigation expanded');
          return next;
        });
      },
      closeMobile: () => setMobileOpen(false),
      openMobile: () => setMobileOpen(true),
      toggleTheme: () => {
        setTheme((current) => {
          const next = current === 'light' ? 'dark' : 'light';
          setAnnouncement(`${next === 'dark' ? 'Dark' : 'Light'} mode enabled`);
          return next;
        });
      },
    }),
    [displayCollapsed, mobileOpen, theme],
  );

  return (
    <ShellContext.Provider value={contextValue}>
      <div className="min-h-screen bg-[var(--atlas-canvas)] text-[var(--atlas-text)]">
        <SidebarNavigation />
        <div
          style={{ marginLeft: sidebarWidth, paddingTop: TOP_BAR_HEIGHT }}
          className="min-w-0 transition-[margin-left] duration-200 ease-out motion-reduce:transition-none max-md:!ml-0 print:!ml-0 print:!pt-0"
        >
          <GlobalHeader />
          <main data-atlas-page-scroll>{children}</main>
        </div>
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {announcement}
        </p>
      </div>
    </ShellContext.Provider>
  );
}
