import { useContext, useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { FiLogOut, FiMenu, FiMessageCircle, FiX } from 'react-icons/fi';
import { AuthContext } from '../AUTH/AuthProvider';
import ThemeToggle from '../ThemeToggle';
import { Avatar, Logo } from '../ui';

export interface NavItem {
  label: string;
  url: string;
  icon: ReactNode;
}
export interface NavGroup {
  label?: string;
  items: NavItem[];
}

const AppShell = ({ home, chatUrl, groups, status }: { home: string; chatUrl: string; groups: NavGroup[]; status?: ReactNode }) => {
  const { logOut, user } = useContext(AuthContext)!;
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false); // desktop: icons only
  const [drawerOpen, setDrawerOpen] = useState(false); // mobile: slide-over
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const current = groups.flatMap((g) => g.items).find((i) => i.url === pathname) ?? groups.flatMap((g) => g.items).find((i) => i.url !== home && pathname.startsWith(`${i.url}/`));
  const date = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const hideLabel = collapsed ? 'lg:hidden' : '';

  return (
    <div className="flex h-dvh overflow-hidden bg-page">
      {drawerOpen && (
        <button
          type="button"
          aria-label="Close menu"
          onClick={() => setDrawerOpen(false)}
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
        />
      )}

      <aside
        className={`on-dark fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r border-line bg-side transition-transform duration-300 lg:visible lg:static lg:translate-x-0 ${
          drawerOpen ? 'translate-x-0' : 'invisible -translate-x-full'
        } ${collapsed ? 'lg:w-16' : ''}`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between overflow-hidden px-4">
          <Link to={home} aria-label="Dashboard" className={collapsed ? 'lg:mx-auto' : ''}>
            <Logo nameClass={hideLabel} />
          </Link>
          <button type="button" aria-label="Close menu" onClick={() => setDrawerOpen(false)} className="icon-btn lg:hidden">
            <FiX size={18} />
          </button>
        </div>

        <nav className="flex-1 overflow-x-hidden overflow-y-auto px-3 pt-2 pb-4">
          {groups.map((group, i) => (
            <div key={group.label ?? i} className={i ? 'mt-6' : ''}>
              {group.label && <p className={`mb-2 px-3 text-xs text-ink-3 ${hideLabel}`}>{group.label}</p>}
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <NavLink
                    key={item.url}
                    to={item.url}
                    end={item.url === home}
                    onClick={() => setDrawerOpen(false)}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      `flex h-9 items-center gap-2.5 px-3 transition-colors ${
                        isActive
                          ? 'bg-raised font-medium text-ink shadow-[inset_3px_0_0_var(--accent)] [&>svg]:text-accent-ink'
                          : 'text-ink-2 hover:bg-raised hover:text-ink [&>svg]:text-ink-3'
                      }`
                    }
                  >
                    {item.icon}
                    <span className={`truncate ${hideLabel}`}>{item.label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-line p-3">
          <button
            type="button"
            onClick={() => logOut()}
            title={collapsed ? 'Log out' : undefined}
            className="flex h-9 w-full items-center gap-2.5 px-3 text-ink-2 transition-colors hover:bg-bad-soft hover:text-bad"
          >
            <FiLogOut size={16} className="shrink-0" />
            <span className={hideLabel}>Log out</span>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line bg-side px-4 lg:px-6">
          <button type="button" aria-label="Open menu" onClick={() => setDrawerOpen(true)} className="icon-btn lg:hidden">
            <FiMenu size={18} />
          </button>
          <button
            type="button"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed((v) => !v)}
            className="icon-btn -ml-2 hidden lg:inline-flex"
          >
            <FiMenu size={18} />
          </button>
          <p className="truncate font-medium text-ink sm:hidden">{current?.label}</p>
          <p className="hidden text-ink-2 sm:block">
            {date}
            <span className="ml-3 font-mono text-[13px] text-ink-3">{time}</span>
          </p>

          <div className="ml-auto flex items-center gap-1">
            {status}
            <ThemeToggle />
            <Link to={chatUrl} aria-label="Team chat" title="Team chat" className="icon-btn">
              <FiMessageCircle size={18} />
            </Link>
            <div className="ml-2 flex items-center gap-2.5 border-l border-line pl-4">
              <Avatar name={user?.name} />
              <div className="hidden leading-tight md:block">
                <p className="font-medium text-ink">{user?.name}</p>
                <p className="mt-0.5 text-xs text-ink-3">{user?.department}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-auto">
          <div className="mx-auto max-w-[1440px] px-4 py-6 lg:px-8 lg:py-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default AppShell;
