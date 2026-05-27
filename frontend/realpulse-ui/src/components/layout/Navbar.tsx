import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Activity, Menu, X, LogOut } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { cn } from '../../lib/utils';

const LINKS = [
  { to: '/map', label: 'Live Map' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/feed', label: 'Feed' },
  { to: '/report', label: 'Report' },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { isAuthenticated, user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => setMenuOpen(false), [location.pathname]);

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-colors duration-300',
        scrolled
          ? 'border-b border-border bg-bg-secondary/90 backdrop-blur-md'
          : 'bg-transparent',
      )}
    >
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5">
        <Link to="/" className="flex items-center gap-2" data-cursor>
          <Activity className="text-accent-cyan" size={22} />
          <span className="font-display text-lg font-bold tracking-wide">
            REAL<span className="text-accent-cyan">PULSE</span>
          </span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} className="relative px-4 py-2">
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'font-mono text-sm uppercase tracking-wider transition-colors',
                      isActive ? 'text-accent-cyan' : 'text-text-muted hover:text-text-primary',
                    )}
                  >
                    {link.label}
                  </span>
                  {isActive && (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute inset-x-3 -bottom-0.5 h-0.5 bg-accent-cyan shadow-glow-cyan"
                    />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {isAuthenticated ? (
            <>
              <span className="font-mono text-xs text-text-muted">
                {user?.name} · <span className="text-accent-amber">{user?.role}</span>
              </span>
              <button
                onClick={() => {
                  logout();
                  navigate('/');
                }}
                className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 font-mono text-xs text-text-muted transition-colors hover:text-accent-red"
              >
                <LogOut size={14} /> Logout
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="rounded-md bg-accent-cyan px-4 py-1.5 font-mono text-xs font-bold uppercase tracking-wider text-bg-primary shadow-glow-cyan"
            >
              Sign In
            </Link>
          )}
        </div>

        <button
          className="text-text-primary md:hidden"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Toggle menu"
        >
          {menuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </nav>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="flex flex-col gap-1 border-b border-border bg-bg-secondary px-5 pb-5 md:hidden"
          >
            {LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className="rounded-md px-3 py-2.5 font-mono text-sm uppercase tracking-wider text-text-muted"
              >
                {link.label}
              </NavLink>
            ))}
            {isAuthenticated ? (
              <button
                onClick={() => {
                  logout();
                  navigate('/');
                }}
                className="mt-2 rounded-md border border-border px-3 py-2.5 text-left font-mono text-sm uppercase tracking-wider text-accent-red"
              >
                Logout
              </button>
            ) : (
              <Link
                to="/login"
                className="mt-2 rounded-md bg-accent-cyan px-3 py-2.5 text-center font-mono text-sm font-bold uppercase tracking-wider text-bg-primary"
              >
                Sign In
              </Link>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
