import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, Map, Radio, Boxes, Clock, Megaphone, Brain, Building2 } from 'lucide-react';
import { useIncidents } from '../hooks/useData';
import { TYPE_ICON, TYPE_LABEL, timeAgo } from '../lib/utils';

gsap.registerPlugin(ScrollTrigger);

const HEADLINE = ['CITY', 'INTELLIGENCE.', 'REAL', 'TIME.'];

const STATS = [
  { value: 2847, label: 'Incidents Tracked', suffix: '' },
  { value: 94, label: 'Response Rate', suffix: '%' },
  { value: 3, label: 'Cities Live', suffix: '' },
];

const PROBLEMS = [
  { icon: Boxes, title: 'Fragmented Data', body: 'Emergency signals scattered across siloed systems with no unified view.' },
  { icon: Clock, title: 'Delayed Response', body: 'Minutes lost to manual triage while incidents escalate on the ground.' },
  { icon: Megaphone, title: 'No Citizen Voice', body: 'Residents on the scene have no fast channel to surface what they see.' },
];

const STEPS = [
  { icon: Megaphone, title: 'Report', body: 'Citizens & sensors stream incidents in real time.' },
  { icon: Brain, title: 'AI Processes', body: 'Events are clustered, scored and ranked by severity.' },
  { icon: Building2, title: 'City Responds', body: 'Officials act on a live, prioritized operating picture.' },
];

export default function Landing() {
  const root = useRef<HTMLDivElement>(null);
  const { data } = useIncidents({ limit: 10 });
  const ticker = data?.content ?? [];

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      // Hero headline stagger
      gsap.from('.hero-word', {
        y: 100,
        opacity: 0,
        duration: 0.9,
        ease: 'power4.out',
        stagger: 0.12,
        delay: 0.2,
      });
      gsap.from('.hero-sub', { opacity: 0, y: 20, duration: 0.8, delay: 0.9 });
      gsap.from('.hero-cta', { opacity: 0, y: 20, duration: 0.7, delay: 1.1, stagger: 0.1 });

      // Skyline path draw
      const paths = gsap.utils.toArray<SVGPathElement>('.skyline-path');
      paths.forEach((p) => {
        const len = p.getTotalLength();
        gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(p, { strokeDashoffset: 0, duration: 2.4, ease: 'power2.out', delay: 0.4 });
      });

      // Stat counters
      gsap.utils.toArray<HTMLElement>('.stat-num').forEach((el) => {
        const target = Number(el.dataset.value || '0');
        const obj = { v: 0 };
        ScrollTrigger.create({
          trigger: el,
          start: 'top 85%',
          once: true,
          onEnter: () =>
            gsap.to(obj, {
              v: target,
              duration: 1.8,
              ease: 'power2.out',
              onUpdate: () => {
                el.textContent = Math.floor(obj.v).toLocaleString() + (el.dataset.suffix || '');
              },
            }),
        });
      });

      // Floating cards drift
      if (!reduced) {
        gsap.utils.toArray<HTMLElement>('.float-card').forEach((el, i) => {
          gsap.to(el, {
            y: '-=22',
            duration: 2.4 + i * 0.5,
            ease: 'sine.inOut',
            repeat: -1,
            yoyo: true,
          });
        });
      }

      // Problem cards alternate slide-in
      gsap.utils.toArray<HTMLElement>('.problem-card').forEach((el, i) => {
        gsap.from(el, {
          x: i % 2 === 0 ? -80 : 80,
          opacity: 0,
          duration: 0.8,
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 85%' },
        });
      });

      // Step connector line draw
      const line = document.querySelector<SVGPathElement>('.step-line');
      if (line) {
        const len = line.getTotalLength();
        gsap.set(line, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(line, {
          strokeDashoffset: 0,
          duration: 1.6,
          ease: 'power2.out',
          scrollTrigger: { trigger: '.steps-section', start: 'top 70%' },
        });
      }
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={root} className="overflow-hidden">
      {/* ---------------- HERO ---------------- */}
      <section className="relative flex min-h-screen items-center justify-center px-5 pt-16">
        <svg
          className="pointer-events-none absolute bottom-0 left-0 w-full opacity-40"
          viewBox="0 0 1440 320"
          fill="none"
          preserveAspectRatio="none"
        >
          <path
            className="skyline-path"
            d="M0 320V200h60v-40h40v60h50v-90h60v90h44v-130h54v130h70v-70h48v70h60v-110h56v110h70v-50h46v50h64v-150h50v150h70v-80h48v80h60v-40h40v40h60v-100h54v100h70V320"
            stroke="#00F5FF"
            strokeWidth="2"
          />
          <path
            className="skyline-path"
            d="M0 320V250h90v-30h60v40h80v-60h70v60h90v-90h80v90h100v-50h70v50h110v-70h80v70h120v-40h70v40h110V320"
            stroke="#FF9500"
            strokeWidth="1.5"
            opacity="0.6"
          />
        </svg>

        {/* floating cards */}
        <div className="pointer-events-none absolute inset-0 hidden lg:block">
          {ticker.slice(0, 4).map((inc, i) => {
            const Icon = TYPE_ICON[inc.type];
            const pos = [
              { top: '22%', left: '8%' },
              { top: '32%', right: '9%' },
              { top: '62%', left: '12%' },
              { top: '58%', right: '11%' },
            ][i];
            return (
              <div
                key={inc.id}
                className="float-card absolute flex items-center gap-2 rounded-lg border border-border bg-bg-card/80 px-3 py-2 backdrop-blur"
                style={pos}
              >
                <Icon size={16} className="text-accent-cyan" />
                <div className="font-mono text-[10px] text-text-muted">
                  <div className="text-text-primary">{TYPE_LABEL[inc.type]}</div>
                  <div>{timeAgo(inc.createdAt)}</div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="relative z-10 mx-auto max-w-4xl text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-border bg-bg-card/60 px-4 py-1.5 font-mono text-xs uppercase tracking-widest text-accent-cyan">
            <Radio size={13} className="animate-live-dot" /> Live Urban Intelligence
          </div>
          <h1 className="font-display text-5xl font-bold leading-[0.95] sm:text-7xl md:text-8xl">
            {HEADLINE.map((w, i) => (
              <span key={i} className="mr-3 inline-block overflow-hidden align-bottom">
                <span
                  className={`hero-word inline-block ${
                    w.includes('REAL') || w.includes('TIME') ? 'text-accent-cyan' : ''
                  }`}
                >
                  {w}
                </span>
              </span>
            ))}
          </h1>
          <p className="hero-sub mx-auto mt-6 max-w-2xl text-lg text-text-muted">
            Aggregate, process and visualize live city events — accidents, floods, fires, outages
            and crime — into one real-time situational picture for citizens and officials.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <motion.div className="hero-cta" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }}>
              <Link
                to="/map"
                className="flex items-center gap-2 rounded-lg bg-accent-cyan px-6 py-3 font-mono text-sm font-bold uppercase tracking-wider text-bg-primary shadow-glow-cyan"
              >
                <Map size={16} /> View Live Map
              </Link>
            </motion.div>
            <motion.div className="hero-cta" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }}>
              <Link
                to="/report"
                className="flex items-center gap-2 rounded-lg border border-border bg-bg-card/60 px-6 py-3 font-mono text-sm font-bold uppercase tracking-wider text-text-primary hover:border-accent-amber"
              >
                Report Incident <ArrowRight size={16} />
              </Link>
            </motion.div>
          </div>

          <div className="mt-16 grid grid-cols-3 gap-4">
            {STATS.map((s) => (
              <div key={s.label} className="rounded-xl border border-border bg-bg-card/50 p-5">
                <div
                  className="stat-num font-display text-3xl font-bold text-accent-cyan sm:text-4xl"
                  data-value={s.value}
                  data-suffix={s.suffix}
                >
                  0{s.suffix}
                </div>
                <div className="mt-1 font-mono text-[11px] uppercase tracking-wider text-text-muted">
                  {s.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- PROBLEM ---------------- */}
      <section className="mx-auto max-w-6xl px-5 py-24">
        <h2 className="mb-3 text-center font-display text-3xl font-bold sm:text-4xl">
          Cities are flying <span className="text-accent-red">blind.</span>
        </h2>
        <p className="mx-auto mb-12 max-w-xl text-center text-text-muted">
          Emergency response is fragmented, slow, and disconnected from the people closest to the
          event.
        </p>
        <div className="grid gap-6 md:grid-cols-3">
          {PROBLEMS.map((p) => (
            <div key={p.title} className="problem-card rounded-2xl border border-border bg-bg-card p-6">
              <motion.div
                whileHover={{ rotate: 8, scale: 1.1 }}
                className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-accent-red/10"
              >
                <p.icon className="text-accent-red" size={22} />
              </motion.div>
              <h3 className="mb-2 font-display text-xl font-semibold">{p.title}</h3>
              <p className="text-sm text-text-muted">{p.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------- HOW IT WORKS ---------------- */}
      <section className="steps-section mx-auto max-w-6xl px-5 py-24">
        <h2 className="mb-16 text-center font-display text-3xl font-bold sm:text-4xl">
          How <span className="text-accent-cyan">RealPulse</span> works
        </h2>
        <div className="relative grid gap-10 md:grid-cols-3">
          <svg className="absolute left-0 top-8 hidden h-2 w-full md:block" preserveAspectRatio="none">
            <path className="step-line" d="M120 4 H1320" stroke="#00F5FF" strokeWidth="2" strokeDasharray="6 6" />
          </svg>
          {STEPS.map((s, i) => (
            <motion.div
              key={s.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.15 }}
              className="relative z-10 text-center"
            >
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-border bg-bg-card shadow-glow-cyan">
                <s.icon className="text-accent-cyan" size={26} />
              </div>
              <div className="mb-2 font-mono text-xs uppercase tracking-widest text-accent-amber">
                Step {i + 1}
              </div>
              <h3 className="mb-2 font-display text-xl font-semibold">{s.title}</h3>
              <p className="mx-auto max-w-xs text-sm text-text-muted">{s.body}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ---------------- TICKER ---------------- */}
      <section className="border-y border-border bg-bg-secondary/60 py-4">
        <div className="group flex overflow-hidden">
          <div className="flex shrink-0 gap-8 pr-8 motion-safe:animate-[marquee_40s_linear_infinite] group-hover:[animation-play-state:paused]">
            <TickerRow items={ticker} />
            <TickerRow items={ticker} />
          </div>
        </div>
        <style>{`@keyframes marquee { from { transform: translateX(0);} to { transform: translateX(-50%);} }`}</style>
      </section>
    </div>
  );
}

function TickerRow({ items }: { items: { id: number; type: keyof typeof TYPE_ICON; title: string; city: string; createdAt: string }[] }) {
  if (items.length === 0) {
    return <span className="px-8 font-mono text-sm text-text-muted">Awaiting live incident feed…</span>;
  }
  return (
    <div className="flex shrink-0 gap-8">
      {items.map((inc) => {
        const Icon = TYPE_ICON[inc.type];
        return (
          <span key={inc.id} className="flex items-center gap-2 whitespace-nowrap font-mono text-sm">
            <Icon size={15} className="text-accent-cyan" />
            <span className="text-text-primary">{inc.title}</span>
            <span className="text-text-muted">— {inc.city} —</span>
            <span className="text-accent-amber">{timeAgo(inc.createdAt)}</span>
          </span>
        );
      })}
    </div>
  );
}
