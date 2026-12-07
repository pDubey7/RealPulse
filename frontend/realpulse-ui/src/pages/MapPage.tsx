import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { MapContainer, Marker, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet.heat';
import { AnimatePresence, motion } from 'framer-motion';
import { Filter, Flame, Layers, X } from 'lucide-react';
import { useHeatmap, useIncidents } from '../hooks/useData';
import { useWebSocket } from '../hooks/useWebSocket';
import {
  CITIES,
  citySlug,
  SEVERITY_COLOR,
  TYPE_ICON,
  TYPE_LABEL,
  timeAgo,
} from '../lib/utils';
import type {
  HeatmapCollection,
  LiveEnvelope,
  Incident,
  IncidentType,
  Severity,
} from '../lib/types';
import { SeverityBadge, StatusChip } from '../components/ui/Badges';

const TYPES: IncidentType[] = ['FIRE', 'FLOOD', 'ACCIDENT', 'POWER_OUTAGE', 'CRIME', 'OTHER'];
const SEVERITIES: Severity[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

function markerIcon(severity: Severity, fresh: boolean): L.DivIcon {
  const color = SEVERITY_COLOR[severity];
  const ring = fresh
    ? `<span class="absolute inset-0 rounded-full animate-pulse-ring" style="background:${color}"></span>`
    : '';
  return L.divIcon({
    className: 'realpulse-marker',
    html: `<div class="relative flex h-4 w-4 items-center justify-center">${ring}
      <span class="relative h-3 w-3 rounded-full" style="background:${color};box-shadow:0 0 10px ${color}"></span></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}

function HeatLayer({ data, visible }: { data?: HeatmapCollection; visible: boolean }) {
  const map = useMap();
  useEffect(() => {
    if (!visible || !data) return;
    const points = data.features.map(
      (f) =>
        [f.geometry.coordinates[1], f.geometry.coordinates[0], f.properties.intensity] as [
          number,
          number,
          number,
        ],
    );
    const layer = (L as typeof L & { heatLayer: Function }).heatLayer(points, {
      radius: 35,
      blur: 25,
      maxZoom: 13,
      gradient: { 0.2: '#00F5FF', 0.5: '#FFD60A', 0.7: '#FF9500', 1.0: '#FF3B3B' },
    });
    layer.addTo(map);
    return () => {
      map.removeLayer(layer);
    };
  }, [data, visible, map]);
  return null;
}

export default function MapPage() {
  const [typeFilter, setTypeFilter] = useState<IncidentType | undefined>();
  const [sevFilter, setSevFilter] = useState<Severity | undefined>();
  const [cityFilter, setCityFilter] = useState<string | undefined>();
  const [showFilters, setShowFilters] = useState(false);
  const [showHeat, setShowHeat] = useState(false);
  const [selected, setSelected] = useState<Incident | null>(null);
  const [liveIds, setLiveIds] = useState<Set<number>>(new Set());
  const [liveIncidents, setLiveIncidents] = useState<Incident[]>([]);

  const { data } = useIncidents({
    type: typeFilter,
    severity: sevFilter,
    city: cityFilter,
    size: 200,
  });
  const { data: heatmap } = useHeatmap(cityFilter);

  const qc = useQueryClient();
  useWebSocket(
    useMemo(
      () => [
        {
          destination: '/topic/incidents',
          onMessage: (body) => {
            const inc = body as Incident;
            setLiveIncidents((prev) =>
              prev.some((p) => p.id === inc.id) ? prev : [inc, ...prev],
            );
            setLiveIds((prev) => new Set(prev).add(inc.id));
            window.setTimeout(() => {
              setLiveIds((prev) => {
                const next = new Set(prev);
                next.delete(inc.id);
                return next;
              });
            }, 6000);
          },
        },
        {
          // Live heatmap: analytics recomputes the city's clusters on every event
          // and notification-service pushes them here, so the layer never polls.
          destination: `/topic/heatmap/${citySlug(cityFilter)}`,
          onMessage: (body) => {
            const env = body as LiveEnvelope<HeatmapCollection>;
            qc.setQueryData(['analytics', 'heatmap', cityFilter ?? 'ALL'], env.data);
          },
        },
      ],
      [cityFilter, qc],
    ),
  );

  const merged = useMemo(() => {
    const base = data?.content ?? [];
    const map = new Map<number, Incident>();
    [...liveIncidents, ...base].forEach((i) => {
      if (typeFilter && i.type !== typeFilter) return;
      if (sevFilter && i.severity !== sevFilter) return;
      if (cityFilter && i.city !== cityFilter) return;
      map.set(i.id, i);
    });
    return Array.from(map.values());
  }, [data, liveIncidents, typeFilter, sevFilter, cityFilter]);

  return (
    <div className="relative h-screen w-full pt-16">
      <MapContainer
        center={[20.5, 76]}
        zoom={5}
        className="h-full w-full"
        zoomControl={false}
      >
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; OpenStreetMap &copy; CARTO'
        />
        <HeatLayer data={heatmap} visible={showHeat} />
        {merged.map((inc) => (
          <Marker
            key={inc.id}
            position={[inc.latitude, inc.longitude]}
            icon={markerIcon(inc.severity, liveIds.has(inc.id))}
            eventHandlers={{ click: () => setSelected(inc) }}
          />
        ))}
      </MapContainer>

      {/* top-right live counter */}
      <div className="pointer-events-none absolute right-4 top-20 z-[500] rounded-lg border border-border bg-bg-card/90 px-4 py-2 backdrop-blur">
        <div className="font-mono text-2xl font-bold text-accent-cyan">{merged.length}</div>
        <div className="font-mono text-[10px] uppercase tracking-wider text-text-muted">
          incidents in view
        </div>
      </div>

      {/* controls */}
      <div className="absolute left-4 top-20 z-[500] flex flex-col gap-2">
        <button
          onClick={() => setShowFilters((v) => !v)}
          className="flex items-center gap-2 rounded-lg border border-border bg-bg-card/90 px-3 py-2 font-mono text-xs uppercase tracking-wider backdrop-blur hover:border-accent-cyan"
        >
          <Filter size={14} /> Filters
        </button>
        <button
          onClick={() => setShowHeat((v) => !v)}
          className={`flex items-center gap-2 rounded-lg border bg-bg-card/90 px-3 py-2 font-mono text-xs uppercase tracking-wider backdrop-blur ${
            showHeat ? 'border-accent-amber text-accent-amber' : 'border-border hover:border-accent-cyan'
          }`}
        >
          {showHeat ? <Flame size={14} /> : <Layers size={14} />} Heatmap
        </button>
      </div>

      {/* filter sidebar */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ x: -320, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -320, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 280, damping: 30 }}
            className="absolute left-4 top-36 z-[600] w-72 rounded-xl border border-border bg-bg-card/95 p-4 backdrop-blur"
          >
            <FilterGroup label="City">
              <Pill active={!cityFilter} onClick={() => setCityFilter(undefined)}>
                All
              </Pill>
              {CITIES.map((c) => (
                <Pill key={c} active={cityFilter === c} onClick={() => setCityFilter(c)}>
                  {c}
                </Pill>
              ))}
            </FilterGroup>
            <FilterGroup label="Type">
              <Pill active={!typeFilter} onClick={() => setTypeFilter(undefined)}>
                All
              </Pill>
              {TYPES.map((t) => (
                <Pill key={t} active={typeFilter === t} onClick={() => setTypeFilter(t)}>
                  {TYPE_LABEL[t]}
                </Pill>
              ))}
            </FilterGroup>
            <FilterGroup label="Severity">
              <Pill active={!sevFilter} onClick={() => setSevFilter(undefined)}>
                All
              </Pill>
              {SEVERITIES.map((s) => (
                <Pill key={s} active={sevFilter === s} onClick={() => setSevFilter(s)}>
                  {s}
                </Pill>
              ))}
            </FilterGroup>
          </motion.div>
        )}
      </AnimatePresence>

      {/* legend */}
      <div className="absolute bottom-4 left-1/2 z-[500] flex -translate-x-1/2 gap-4 rounded-lg border border-border bg-bg-card/90 px-4 py-2 backdrop-blur">
        {SEVERITIES.map((s) => (
          <div key={s} className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-text-muted">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: SEVERITY_COLOR[s] }} />
            {s}
          </div>
        ))}
      </div>

      {/* selected incident panel */}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', stiffness: 280, damping: 32 }}
            className="absolute bottom-4 right-4 z-[700] w-[min(92vw,380px)] rounded-2xl border border-border bg-bg-card/95 p-5 backdrop-blur"
          >
            <button
              onClick={() => setSelected(null)}
              className="absolute right-3 top-3 text-text-muted hover:text-text-primary"
            >
              <X size={18} />
            </button>
            <PanelBody incident={selected} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function PanelBody({ incident }: { incident: Incident }) {
  const Icon = TYPE_ICON[incident.type];
  const color = SEVERITY_COLOR[incident.severity];
  return (
    <>
      <div className="mb-3 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ background: `${color}1A` }}>
          <Icon size={20} style={{ color }} />
        </div>
        <div>
          <div className="font-mono text-[10px] uppercase tracking-wider text-text-muted">
            {TYPE_LABEL[incident.type]} · {incident.city}
          </div>
          <h3 className="font-display text-lg font-semibold leading-tight">{incident.title}</h3>
        </div>
      </div>
      <p className="mb-4 text-sm text-text-muted">{incident.description}</p>
      <div className="flex flex-wrap items-center gap-2">
        <SeverityBadge severity={incident.severity} />
        <StatusChip status={incident.status} />
        <span className="ml-auto font-mono text-[11px] text-text-muted">
          {timeAgo(incident.createdAt)}
        </span>
      </div>
      <div className="mt-3 font-mono text-[11px] text-text-muted">
        {incident.latitude.toFixed(4)}, {incident.longitude.toFixed(4)} · by {incident.reportedBy || '—'}
      </div>
    </>
  );
}

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-4 last:mb-0">
      <div className="mb-2 font-mono text-[10px] uppercase tracking-widest text-text-muted">{label}</div>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

function Pill({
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
      className={`rounded-full px-2.5 py-1 font-mono text-[11px] transition-colors ${
        active
          ? 'bg-accent-cyan text-bg-primary'
          : 'border border-border text-text-muted hover:text-text-primary'
      }`}
    >
      {children}
    </button>
  );
}
