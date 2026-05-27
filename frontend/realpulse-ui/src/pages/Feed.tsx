import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useIncidents } from '../hooks/useData';
import { useWebSocket } from '../hooks/useWebSocket';
import { TYPE_LABEL } from '../lib/utils';
import type { Incident, IncidentType, Severity } from '../lib/types';
import IncidentCard from '../components/incident/IncidentCard';
import { CardSkeleton } from '../components/ui/Skeleton';

const TYPES: IncidentType[] = ['FIRE', 'FLOOD', 'ACCIDENT', 'POWER_OUTAGE', 'CRIME', 'OTHER'];
const SEVERITIES: Severity[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const PAGE_SIZE = 12;

export default function Feed() {
  const [type, setType] = useState<IncidentType | undefined>();
  const [severity, setSeverity] = useState<Severity | undefined>();
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<Incident[]>([]);
  const sentinel = useRef<HTMLDivElement>(null);

  const { data, isLoading, isFetching } = useIncidents({
    type,
    severity,
    page,
    size: PAGE_SIZE,
  });

  // Reset the accumulated list whenever filters change.
  useEffect(() => {
    setPage(0);
    setItems([]);
  }, [type, severity]);

  // Append (or replace on page 0) as pages arrive.
  useEffect(() => {
    if (!data) return;
    setItems((prev) => {
      const merged = data.page === 0 ? data.content : [...prev, ...data.content];
      const dedup = new Map<number, Incident>();
      merged.forEach((i) => dedup.set(i.id, i));
      return Array.from(dedup.values());
    });
  }, [data]);

  const { connected } = useWebSocket(
    useMemo(
      () => [
        {
          destination: '/topic/incidents',
          onMessage: (body) => {
            const inc = body as Incident;
            if (type && inc.type !== type) return;
            if (severity && inc.severity !== severity) return;
            setItems((prev) => (prev.some((p) => p.id === inc.id) ? prev : [inc, ...prev]));
          },
        },
      ],
      [type, severity],
    ),
  );

  // Infinite scroll
  useEffect(() => {
    if (!sentinel.current || !data || data.last) return;
    const el = sentinel.current;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !isFetching) {
          setPage((p) => p + 1);
        }
      },
      { rootMargin: '200px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [data, isFetching]);

  const sorted = useMemo(
    () =>
      [...items].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    [items],
  );

  return (
    <div className="mx-auto max-w-3xl px-5 pb-16 pt-24">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Incident Feed</h1>
          <p className="font-mono text-xs uppercase tracking-wider text-text-muted">
            Newest first · streaming
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-border bg-bg-card px-3 py-1.5">
          <span
            className={`h-2 w-2 rounded-full ${
              connected ? 'bg-accent-green animate-live-dot' : 'bg-text-muted'
            }`}
          />
          <span className="font-mono text-[11px] uppercase tracking-wider text-text-muted">
            {connected ? 'Live' : 'Offline'}
          </span>
        </div>
      </div>

      {/* filter bar */}
      <motion.div layout className="mb-6 flex flex-wrap gap-2">
        <FilterPill active={!type && !severity} onClick={() => { setType(undefined); setSeverity(undefined); }}>
          All
        </FilterPill>
        {TYPES.map((t) => (
          <FilterPill key={t} active={type === t} onClick={() => setType(type === t ? undefined : t)}>
            {TYPE_LABEL[t]}
          </FilterPill>
        ))}
        {SEVERITIES.map((s) => (
          <FilterPill
            key={s}
            active={severity === s}
            onClick={() => setSeverity(severity === s ? undefined : s)}
          >
            {s}
          </FilterPill>
        ))}
      </motion.div>

      {isLoading && items.length === 0 ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      ) : (
        <motion.div layout className="space-y-3">
          <AnimatePresence initial={false}>
            {sorted.map((inc) => (
              <motion.div
                key={inc.id}
                layout
                initial={{ opacity: 0, y: -60 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 320, damping: 30 }}
              >
                <IncidentCard incident={inc} />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      {sorted.length === 0 && !isLoading && (
        <div className="py-16 text-center font-mono text-sm text-text-muted">
          No incidents match these filters.
        </div>
      )}

      <div ref={sentinel} className="h-10" />
      {isFetching && items.length > 0 && (
        <div className="py-4 text-center font-mono text-xs text-text-muted">Loading more…</div>
      )}
    </div>
  );
}

function FilterPill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <motion.button
      layout
      onClick={onClick}
      whileTap={{ scale: 0.94 }}
      className={`rounded-full px-3.5 py-1.5 font-mono text-xs uppercase tracking-wider transition-colors ${
        active
          ? 'bg-accent-cyan text-bg-primary'
          : 'border border-border text-text-muted hover:text-text-primary'
      }`}
    >
      {children}
    </motion.button>
  );
}
