export type IncidentType =
  | 'FIRE'
  | 'FLOOD'
  | 'ACCIDENT'
  | 'POWER_OUTAGE'
  | 'CRIME'
  | 'OTHER';

export type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type IncidentStatus = 'REPORTED' | 'VERIFIED' | 'RESOLVED';

export type Role = 'CITIZEN' | 'OFFICIAL';

export interface Incident {
  id: number;
  title: string;
  type: IncidentType;
  severity: Severity;
  latitude: number;
  longitude: number;
  description: string;
  city: string;
  reportedBy: string;
  status: IncidentStatus;
  imageUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PagedResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: AuthUser;
}

export interface IncidentFilters {
  type?: IncidentType;
  severity?: Severity;
  city?: string;
  from?: string;
  to?: string;
  page?: number;
  size?: number;
  limit?: number;
}

export interface StatsResponse {
  city: string;
  period: string;
  total: number;
  criticalActive: number;
  alertsDispatched?: number;
  byType: Record<string, number>;
  bySeverity: Record<string, number>;
  byStatus: Record<string, number>;
  trend: { label: string; count: number }[];
}

export interface TrendingZone {
  zone: string;
  city: string;
  count: number;
  delta: number;
  latitude: number;
  longitude: number;
}

export interface HeatmapFeature {
  type: 'Feature';
  geometry: { type: 'Point'; coordinates: [number, number] };
  properties: {
    count: number;
    weight: number;
    intensity: number;
    dominantSeverity: Severity;
    city: string;
  };
}

export interface HeatmapCollection {
  type: 'FeatureCollection';
  features: HeatmapFeature[];
}

/** Envelope pushed by notification-service for analytics topics. */
export interface LiveEnvelope<T> {
  incidentId: number;
  city: string;
  trigger: string;
  computedAt: string;
  data: T;
}
