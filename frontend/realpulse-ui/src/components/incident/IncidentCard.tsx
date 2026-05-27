import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, MapPin } from 'lucide-react';
import type { Incident } from '../../lib/types';
import { SEVERITY_COLOR, TYPE_ICON, TYPE_LABEL, timeAgo } from '../../lib/utils';
import { SeverityBadge, StatusChip } from '../ui/Badges';

export default function IncidentCard({ incident }: { incident: Incident }) {
  const [expanded, setExpanded] = useState(false);
  const Icon = TYPE_ICON[incident.type];
  const color = SEVERITY_COLOR[incident.severity];

  return (
    <motion.article
      layout
      className="overflow-hidden rounded-xl border border-border bg-bg-card"
      style={{ borderLeft: `4px solid ${color}` }}
    >
      <div className="flex items-start gap-3 p-4">
        <div
          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
          style={{ backgroundColor: `${color}1A` }}
        >
          <Icon size={18} style={{ color }} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="truncate font-display text-base font-semibold text-text-primary">
              {incident.title}
            </h3>
            <SeverityBadge severity={incident.severity} />
          </div>
          <p className="mt-1 line-clamp-1 text-sm text-text-muted">{incident.description}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono text-[11px] text-text-muted">
            <span className="inline-flex items-center gap-1 text-accent-cyan">
              <MapPin size={12} /> {incident.city}
            </span>
            <span>{TYPE_LABEL[incident.type]}</span>
            <StatusChip status={incident.status} />
            <span className="ml-auto">{timeAgo(incident.createdAt)}</span>
            <button
              onClick={() => setExpanded((v) => !v)}
              className="text-text-muted hover:text-accent-cyan"
              aria-label="Expand"
            >
              <ChevronDown
                size={16}
                className="transition-transform"
                style={{ transform: expanded ? 'rotate(180deg)' : 'none' }}
              />
            </button>
          </div>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-border"
          >
            <div className="grid grid-cols-2 gap-3 px-4 py-3 font-mono text-xs text-text-muted">
              <Detail label="Reported by" value={incident.reportedBy || '—'} />
              <Detail label="Incident ID" value={`#${incident.id}`} />
              <Detail
                label="Coordinates"
                value={`${incident.latitude.toFixed(4)}, ${incident.longitude.toFixed(4)}`}
              />
              <Detail label="Updated" value={timeAgo(incident.updatedAt)} />
              <div className="col-span-2">
                <span className="text-text-muted/70">Description</span>
                <p className="mt-1 text-text-primary">{incident.description}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="text-text-muted/70">{label}</span>
      <p className="text-text-primary">{value}</p>
    </div>
  );
}
