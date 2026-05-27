import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/ui/Toast';
import AuthAside from '../components/layout/AuthAside';

const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.1 } },
};
const item = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0 },
};

export default function Login() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string })?.from || '/dashboard';

  const [email, setEmail] = useState('citizen@demo.com');
  const [password, setPassword] = useState('Demo@123');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
      toast.push('success', 'Authenticated. Welcome back.');
      navigate(from, { replace: true });
    } catch {
      toast.push('error', 'Invalid credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <AuthAside />
      <div className="flex items-center justify-center px-5 py-24">
        <motion.form
          variants={stagger}
          initial="hidden"
          animate="show"
          onSubmit={submit}
          className="w-full max-w-sm"
        >
          <motion.h1 variants={item} className="mb-1 font-display text-3xl font-bold">
            Sign In
          </motion.h1>
          <motion.p variants={item} className="mb-8 font-mono text-xs uppercase tracking-wider text-text-muted">
            Access your command center
          </motion.p>

          <motion.div variants={item} className="mb-4">
            <label className="auth-label">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="auth-input"
              required
            />
          </motion.div>
          <motion.div variants={item} className="mb-6">
            <label className="auth-label">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="auth-input"
              required
            />
          </motion.div>

          <motion.button
            variants={item}
            type="submit"
            disabled={loading}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="w-full rounded-lg bg-accent-cyan py-3 font-mono text-sm font-bold uppercase tracking-wider text-bg-primary shadow-glow-cyan disabled:opacity-50"
          >
            {loading ? 'Authenticating…' : 'Sign In'}
          </motion.button>

          <motion.p variants={item} className="mt-6 text-center font-mono text-xs text-text-muted">
            No account?{' '}
            <Link to="/register" className="text-accent-cyan">
              Register
            </Link>
          </motion.p>
          <motion.div
            variants={item}
            className="mt-6 rounded-lg border border-border bg-bg-card/50 p-3 font-mono text-[11px] text-text-muted"
          >
            <div className="mb-1 text-accent-amber">Demo accounts</div>
            citizen@demo.com · Demo@123
            <br />
            official@demo.com · Demo@123
          </motion.div>
        </motion.form>
      </div>
      <style>{`.auth-label{display:block;margin-bottom:0.4rem;font-family:'JetBrains Mono',monospace;font-size:0.7rem;text-transform:uppercase;letter-spacing:0.1em;color:var(--text-muted)}.auth-input{width:100%;border-radius:0.5rem;border:1px solid var(--border);background:var(--bg-secondary);padding:0.7rem 0.9rem;color:var(--text-primary);font-family:'JetBrains Mono',monospace;outline:none}.auth-input:focus{border-color:var(--accent-cyan);box-shadow:var(--glow-cyan)}`}</style>
    </div>
  );
}
