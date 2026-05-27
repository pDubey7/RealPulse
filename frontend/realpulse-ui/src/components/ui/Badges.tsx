import { SEVERITY_COLOR, STATUS_COLOR, TYPE_ICON, TYPE_LABEL } from '../../lib/utils';
import type { IncidentStatus, IncidentType, Severity } from '../../lib/types';

export function SeverityBadge({ severity }: { severity: Severity }) {
  const color = SEVERITY_COLOR[severity];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wider"
      style={{ color, backgroundColor: `${color}1A`, border: `1px solid ${color}40` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
      {severity}
    </span>
  );
}

export function StatusChip({ status }: { status: IncidentStatus }) {
  const color = STATUS_COLOR[status];
  return (
    <span
      className="inline-flex items-center rounded px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider"
      style={{ color, backgroundColor: `${color}14`, border: `1px solid ${color}38` }}
    >
      {status}
    </span>
  );
}

export function TypeBadge({ type }: { type: IncidentType }) {
  const Icon = TYPE_ICON[type];
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-xs text-text-muted">
      <Icon size={14} className="text-accent-cyan" />
      {TYPE_LABEL[type]}
    </span>
  );
}
