import { useLayoutEffect, useRef } from 'react';
import { Activity } from 'lucide-react';
import gsap from 'gsap';

/** Left split-screen panel with slowly drifting GSAP shapes. */
export default function AuthAside() {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      gsap.utils.toArray<HTMLElement>('.auth-shape').forEach((el, i) => {
        gsap.to(el, {
          x: `random(-40, 40)`,
          y: `random(-40, 40)`,
          rotate: `random(-25, 25)`,
          duration: 6 + i,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
        });
      });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={root}
      className="relative hidden overflow-hidden bg-bg-secondary lg:flex lg:flex-col lg:justify-between lg:p-12"
    >
      <div className="absolute inset-0 bg-grid-lines bg-grid opacity-30" />
      <div className="auth-shape absolute left-10 top-24 h-40 w-40 rounded-3xl border border-accent-cyan/30" />
      <div className="auth-shape absolute right-16 top-1/3 h-24 w-24 rounded-full bg-accent-cyan/10" />
      <div className="auth-shape absolute bottom-24 left-1/3 h-32 w-32 rotate-45 border border-accent-amber/30" />

      <div className="relative z-10 flex items-center gap-2">
        <Activity className="text-accent-cyan" size={26} />
        <span className="font-display text-2xl font-bold tracking-wide">
          REAL<span className="text-accent-cyan">PULSE</span>
        </span>
      </div>
      <div className="relative z-10">
        <h2 className="font-display text-4xl font-bold leading-tight">
          The city's nervous system,{' '}
          <span className="text-accent-cyan">in real time.</span>
        </h2>
        <p className="mt-4 max-w-md text-text-muted">
          Sign in to report incidents, track live response, and access the analytics command center.
        </p>
      </div>
      <div className="relative z-10 font-mono text-xs text-text-muted">
        © {new Date().getFullYear()} RealPulse · Urban Incident Intelligence
      </div>
    </div>
  );
}
