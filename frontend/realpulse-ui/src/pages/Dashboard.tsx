import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertTriangle, BellRing, CheckCircle2, TrendingUp } from 'lucide-react';
import { useIncidents, useStats, useTrending } from '../hooks/useData';
import { useWebSocket } from '../hooks/useWebSocket';
import { CITIES, SEVERITY_COLOR, TYPE_LABEL, citySlug, timeAgo } from '../lib/utils';
import type { Incident, IncidentType, LiveEnvelope, StatsResponse, TrendingZone } from '../lib/types';
import { SeverityBadge } from '../components/ui/Badges';
import { Skeleton } from '../components/ui/Skeleton';

const PERIODS = ['24h', '7d', '30d'];
const TYPE_COLORS: Record<string, string> = {
  FIRE: '#FF3B3B',
  FLOOD: '#00F5FF',
  ACCIDENT: '#FF9500',
  POWER_OUTAGE: '#FFD60A',
  CRIME: '#B388FF',
  OTHER: '#6B7A99',
};

export default function Dashboard() {
  const [period, setPeriod] = useState('24h');
  const [city, setCity] = useState<string | undefined>();
  const { data: stats, isLoading } = useStats(city, period);
  const { data: trending } = useTrending();
  const { data: incidentsData } = useIncidents({ city, size: 200 });
  const [live, setLive] = useState<Incident[]>([]);
  const qc = useQueryClient();

  useWebSocket(
    useMemo(
      () => [
        {
          destination: '/topic/incidents',
          onMessage: (body) => {
            const inc = body as Incident;
            setLive((prev) => [inc, ...prev].slice(0, 12));
          },
        },
        {
          // Stats for all three periods of the selected scope, pushed after every change.
          destination: `/topic/stats/${citySlug(city)}`,
          onMessage: (body) => {
            const env = body as LiveEnvelope<Record<string, StatsResponse>>;
            Object.entries(env.data).forEach(([p, s]) =>
              qc.setQueryData(['analytics', 'stats', city ?? 'ALL', p], s),
            );
          },
        },
        {
          destination: '/topic/trending',
          onMessage: (body) => {
            const env = body as LiveEnvelope<TrendingZone[]>;
            qc.setQueryData(['analytics', 'trending'], env.data);
          },
        },
      ],
      [city, qc],
    ),
  );

  const incidents = incidentsData?.content ?? [];

  const donutData = useMemo(
    () =>
      Object.entries(stats?.byType ?? {}).map(([name, value]) => ({
        name,
        value,
      })),
    [stats],
  );

  const resolvedRate = useMemo(() => {
    if (!stats || stats.total === 0) return 0;
    return Math.round(((stats.byStatus?.RESOLVED ?? 0) / stats.total) * 100);
  }, [stats]);

  const reportsToday = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return incidents.filter((i) => new Date(i.createdAt) >= start).length;
  }, [incidents]);

  const grid = useMemo(() => buildSeverityGrid(incidents), [incidents]);

  const feed = useMemo(() => {
    const map = new Map<number, Incident>();
    [...live, ...incidents].forEach((i) => map.set(i.id, i));
    return Array.from(map.values())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 10);
  }, [live, incidents]);

  return (
    <div className="mx-auto max-w-7xl px-5 pb-16 pt-24">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Analytics Command</h1>
          <p className="font-mono text-xs uppercase tracking-wider text-text-muted">
            Live situational metrics
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="flex rounded-lg border border-border bg-bg-card p-1">
            <Toggle active={!city} onClick={() => setCity(undefined)}>
              All
            </Toggle>
            {CITIES.map((c) => (
              <Toggle key={c} active={city === c} onClick={() => setCity(c)}>
                {c}
              </Toggle>
            ))}
          </div>
          <div className="flex rounded-lg border border-border bg-bg-card p-1">
            {PERIODS.map((p) => (
              <Toggle key={p} active={period === p} onClick={() => setPeriod(p)}>
                {p}
              </Toggle>
            ))}
          </div>
        </div>
      </div>

      {/* stat row */}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <MetricCard
          icon={Activity}
          label="Total Incidents"
          value={stats?.total ?? 0}
          accent="#00F5FF"
          trend="up"
          loading={isLoading}
        />
        <MetricCard
          icon={AlertTriangle}
          label="Critical Active"
          value={stats?.criticalActive ?? 0}
          accent="#FF3B3B"
          trend="up"
          loading={isLoading}
        />
        <MetricCard
          icon={CheckCircle2}
          label="Resolved Rate"
          value={resolvedRate}
          suffix="%"
          accent="#22FFA7"
          trend="up"
          loading={isLoading}
        />
        <MetricCard
          icon={BellRing}
          label="Alerts Dispatched"
          value={stats?.alertsDispatched ?? 0}
          accent="#B388FF"
          trend="up"
          loading={isLoading}
        />
        <MetricCard
          icon={TrendingUp}
          label="Reports Today"
          value={reportsToday}
          accent="#FF9500"
          trend="up"
          loading={isLoading}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* left/main column */}
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Incidents Per Hour / Day">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={stats?.trend ?? []}>
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#6B7A99', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                  interval="preserveStartEnd"
                />
                <YAxis tick={{ fill: '#6B7A99', fontSize: 10 }} allowDecimals={false} width={28} />
                <Tooltip
                  cursor={{ fill: 'rgba(0,245,255,0.06)' }}
                  contentStyle={{
                    background: '#111827',
                    border: '1px solid rgba(0,245,255,0.4)',
                    borderRadius: 8,
                    fontFamily: 'JetBrains Mono',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" fill="#FF9500" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Panel>

          <Panel title="Severity Density · 7d × 24h">
            <div className="overflow-x-auto">
              <div className="grid min-w-[640px] grid-cols-[auto_repeat(24,1fr)] gap-1">
                <div />
                {Array.from({ length: 24 }).map((_, h) => (
                  <div key={h} className="text-center font-mono text-[8px] text-text-muted">
                    {h % 3 === 0 ? h : ''}
                  </div>
                ))}
                {grid.map((row, d) => (
                  <Row key={d} day={DAY_LABELS[d]} cells={row} />
                ))}
              </div>
            </div>
          </Panel>
        </div>

        {/* right column */}
        <div className="space-y-6">
          <Panel title="Incident Types">
            {donutData.length === 0 ? (
              <EmptyState />
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                    isAnimationActive
                  >
                    {donutData.map((d) => (
                      <Cell key={d.name} fill={TYPE_COLORS[d.name] ?? '#6B7A99'} stroke="#080C14" />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: '#111827',
                      border: '1px solid rgba(0,245,255,0.4)',
                      borderRadius: 8,
                      fontFamily: 'JetBrains Mono',
                      fontSize: 12,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              {donutData.map((d) => (
                <span key={d.name} className="flex items-center gap-1 font-mono text-[10px] text-text-muted">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: TYPE_COLORS[d.name] ?? '#6B7A99' }}
                  />
                  {TYPE_LABEL[d.name as IncidentType] ?? d.name}
                </span>
              ))}
            </div>
          </Panel>

          <Panel title="Trending Zones">
            <div className="space-y-3">
              {(trending ?? []).map((z, i) => {
                const max = Math.max(...(trending ?? []).map((t) => t.count), 1);
                return (
                  <div key={z.zone}>
                    <div className="mb-1 flex items-center justify-between font-mono text-[11px]">
                      <span className="text-text-primary">
                        <span className="text-accent-amber">#{i + 1}</span> {z.zone}
                      </span>
                      <span className="text-text-muted">
                        {z.count}{' '}
                        <span className={z.delta >= 0 ? 'text-accent-red' : 'text-accent-green'}>
                          {z.delta >= 0 ? `▲${z.delta}` : `▼${Math.abs(z.delta)}`}
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5">
                      <motion.div
                        className="h-full rounded-full bg-accent-cyan"
                        initial={{ width: 0 }}
                        animate={{ width: `${(z.count / max) * 100}%` }}
                        transition={{ duration: 0.8, delay: i * 0.08 }}
                      />
                    </div>
                  </div>
                );
              })}
              {(trending ?? []).length === 0 && <EmptyState />}
            </div>
          </Panel>

          <Panel title="Live Feed">
            <div className="space-y-2">
              <AnimatePresence initial={false}>
                {feed.map((inc) => (
                  <motion.div
                    key={inc.id}
                    layout
                    initial={{ opacity: 0, y: -12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center gap-2 rounded-lg border border-border bg-bg-secondary/50 px-3 py-2"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ background: SEVERITY_COLOR[inc.severity] }}
                    />
                    <span className="min-w-0 flex-1 truncate font-mono text-xs text-text-primary">
                      {inc.title}
                    </span>
                    <span className="font-mono text-[10px] text-text-muted">
                      {timeAgo(inc.createdAt)}
                    </span>
                  </motion.div>
                ))}
              </AnimatePresence>
              {feed.length === 0 && <EmptyState />}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function buildSeverityGrid(incidents: Incident[]): number[][] {
  const grid: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0));
  incidents.forEach((i) => {
    const d = new Date(i.createdAt);
    const day = (d.getDay() + 6) % 7; // Mon=0
    grid[day][d.getHours()] += 1;
  });
  return grid;
}

function Row({ day, cells }: { day: string; cells: number[] }) {
  const max = Math.max(...cells, 1);
  return (
    <>
      <div className="pr-1 font-mono text-[9px] leading-4 text-text-muted">{day}</div>
      {cells.map((c, h) => {
        const intensity = c / max;
        return (
          <motion.div
            key={h}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            title={`${c} incidents`}
            className="aspect-square rounded-[2px]"
            style={{
              backgroundColor:
                c === 0 ? 'rgba(255,255,255,0.04)' : `rgba(0,245,255,${0.15 + intensity * 0.85})`,
            }}
          />
        );
      })}
    </>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  suffix,
  accent,
  trend,
  loading,
}: {
  icon: typeof Activity;
  label: string;
  value: number;
  suffix?: string;
  accent: string;
  trend: 'up' | 'down';
  loading?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-xl border border-border bg-bg-card p-4"
    >
      <div
        className="absolute -right-6 -top-6 h-20 w-20 rounded-full blur-2xl"
        style={{ background: `${accent}22` }}
      />
      <div className="mb-2 flex items-center justify-between">
        <Icon size={18} style={{ color: accent }} />
        <span className="font-mono text-xs" style={{ color: accent }}>
          {trend === 'up' ? '↑' : '↓'}
        </span>
      </div>
      {loading ? (
        <Skeleton className="h-8 w-16" />
      ) : (
        <div className="font-display text-3xl font-bold" style={{ color: accent }}>
          {value.toLocaleString()}
          {suffix}
        </div>
      )}
      <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-text-muted">
        {label}
      </div>
    </motion.div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border border-border bg-bg-card p-4"
    >
      <h3 className="mb-3 font-mono text-xs uppercase tracking-widest text-text-muted">{title}</h3>
      {children}
    </motion.section>
  );
}

function Toggle({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-md px-3 py-1 font-mono text-xs uppercase tracking-wider transition-colors ${
        active ? 'bg-accent-cyan text-bg-primary' : 'text-text-muted hover:text-text-primary'
      }`}
    >
      {children}
    </button>
  );
}

function EmptyState() {
  return (
    <div className="py-6 text-center font-mono text-xs text-text-muted">No data for this range</div>
  );
}
