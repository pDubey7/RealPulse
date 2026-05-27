import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/ui/Toast';
import AuthAside from '../components/layout/AuthAside';
import type { Role } from '../lib/types';

const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.1 } } };
const item = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } };

export default function Register() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('CITIZEN');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await register(name, email, password, role);
      toast.push('success', 'Account created. Welcome to RealPulse.');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Registration failed.';
      toast.push('error', msg);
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
            Create Account
          </motion.h1>
          <motion.p variants={item} className="mb-8 font-mono text-xs uppercase tracking-wider text-text-muted">
            Join the network
          </motion.p>

          <motion.div variants={item} className="mb-4">
            <label className="auth-label">Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="auth-input" required />
          </motion.div>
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
          <motion.div variants={item} className="mb-4">
            <label className="auth-label">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              className="auth-input"
              required
            />
          </motion.div>
          <motion.div variants={item} className="mb-6">
            <label className="auth-label">Role</label>
            <div className="flex gap-2">
              {(['CITIZEN', 'OFFICIAL'] as Role[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`flex-1 rounded-lg border py-2 font-mono text-xs uppercase tracking-wider ${
                    role === r
                      ? 'border-accent-cyan bg-accent-cyan/10 text-accent-cyan'
                      : 'border-border text-text-muted'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </motion.div>

          <motion.button
            variants={item}
            type="submit"
            disabled={loading}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="w-full rounded-lg bg-accent-cyan py-3 font-mono text-sm font-bold uppercase tracking-wider text-bg-primary shadow-glow-cyan disabled:opacity-50"
          >
            {loading ? 'Creating…' : 'Create Account'}
          </motion.button>

          <motion.p variants={item} className="mt-6 text-center font-mono text-xs text-text-muted">
            Already registered?{' '}
            <Link to="/login" className="text-accent-cyan">
              Sign in
            </Link>
          </motion.p>
        </motion.form>
      </div>
      <style>{`.auth-label{display:block;margin-bottom:0.4rem;font-family:'JetBrains Mono',monospace;font-size:0.7rem;text-transform:uppercase;letter-spacing:0.1em;color:var(--text-muted)}.auth-input{width:100%;border-radius:0.5rem;border:1px solid var(--border);background:var(--bg-secondary);padding:0.7rem 0.9rem;color:var(--text-primary);font-family:'JetBrains Mono',monospace;outline:none}.auth-input:focus{border-color:var(--accent-cyan);box-shadow:var(--glow-cyan)}`}</style>
    </div>
  );
}
