import { useContext, useState } from 'react';
import { FiChevronDown, FiGrid, FiLogOut } from 'react-icons/fi';
import { Link, useLocation, useNavigate } from 'react-router';
import { AuthContext } from './AUTH/AuthProvider';
import { getDashboardRoute } from './route/roleRoutes';
import ThemeToggle from './ThemeToggle';
import { Avatar, Logo } from './ui';

const Navbar = () => {
  const [showUserMenu, setShowUserMenu] = useState(false);
  const { user, isAuthenticated, isLoading, logOut } = useContext(AuthContext)!;
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const handleLogout = async () => {
    await logOut();
    setShowUserMenu(false);
    navigate('/');
  };

  return (
    <header className="on-dark sticky top-0 z-50 border-b border-line bg-side">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/">
          <Logo />
        </Link>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          {!isLoading && !isAuthenticated && pathname !== '/get-started' && (
            <Link to="/get-started" className="btn btn-sm btn-secondary">
              Log in
            </Link>
          )}
          {isAuthenticated && (
            <div
              className="relative"
              onKeyDown={(e) => e.key === 'Escape' && setShowUserMenu(false)}
              onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setShowUserMenu(false)}
            >
              <button
                type="button"
                aria-expanded={showUserMenu}
                onClick={() => setShowUserMenu((v) => !v)}
                className="flex h-11 items-center gap-2.5 px-2 text-ink transition-colors hover:bg-raised"
              >
                <Avatar name={user?.name} size="sm" />
                <span className="hidden font-medium sm:inline">{user?.name}</span>
                <FiChevronDown size={16} className="text-ink-3" />
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-60 overflow-hidden border border-line bg-card p-1 shadow-float">
                  <div className="px-3 py-2.5">
                    <p className="truncate font-medium text-ink">{user?.name}</p>
                    <p className="truncate text-[13px] text-ink-2">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(getDashboardRoute(user?.role))}
                    className="flex h-9 w-full items-center gap-2.5 px-3 text-ink transition-colors hover:bg-raised"
                  >
                    <FiGrid size={16} className="text-ink-3" /> Go to dashboard
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex h-9 w-full items-center gap-2.5 px-3 text-ink transition-colors hover:bg-bad-soft hover:text-bad"
                  >
                    <FiLogOut size={16} className="text-ink-3" /> Log out
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
