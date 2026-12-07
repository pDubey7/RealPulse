import {
  Flame,
  Waves,
  Car,
  Zap,
  ShieldAlert,
  AlertCircle,
  type LucideIcon,
} from 'lucide-react';
import type { IncidentType, Severity, IncidentStatus } from './types';

export const SEVERITY_COLOR: Record<Severity, string> = {
  LOW: '#00F5FF',
  MEDIUM: '#FFD60A',
  HIGH: '#FF9500',
  CRITICAL: '#FF3B3B',
};

export const STATUS_COLOR: Record<IncidentStatus, string> = {
  REPORTED: '#00F5FF',
  VERIFIED: '#FF9500',
  RESOLVED: '#22FFA7',
};

export const TYPE_ICON: Record<IncidentType, LucideIcon> = {
  FIRE: Flame,
  FLOOD: Waves,
  ACCIDENT: Car,
  POWER_OUTAGE: Zap,
  CRIME: ShieldAlert,
  OTHER: AlertCircle,
};

export const TYPE_LABEL: Record<IncidentType, string> = {
  FIRE: 'Fire',
  FLOOD: 'Flood',
  ACCIDENT: 'Accident',
  POWER_OUTAGE: 'Power Outage',
  CRIME: 'Crime',
  OTHER: 'Other',
};

export const CITY_CENTER: Record<string, [number, number]> = {
  Mumbai: [19.076, 72.8777],
  Delhi: [28.6139, 77.209],
  Bangalore: [12.9716, 77.5946],
};

export const CITIES = Object.keys(CITY_CENTER);

/** Same slug rule as notification-service: "New Delhi" -> "new-delhi"; no city -> "all". */
export function citySlug(city?: string): string {
  return city ? city.trim().toLowerCase().replace(/\s+/g, '-') : 'all';
}

export function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  const diff = Math.max(0, Date.now() - then);
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  return `${day}d ago`;
}

export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
