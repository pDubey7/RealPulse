import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { api } from '../lib/api';
import type {
  HeatmapCollection,
  Incident,
  IncidentFilters,
  PagedResponse,
  StatsResponse,
  TrendingZone,
} from '../lib/types';

function filterParams(f: IncidentFilters): Record<string, string | number> {
  const p: Record<string, string | number> = {};
  if (f.type) p.type = f.type;
  if (f.severity) p.severity = f.severity;
  if (f.city) p.city = f.city;
  if (f.from) p.from = f.from;
  if (f.to) p.to = f.to;
  if (f.page !== undefined) p.page = f.page;
  if (f.size !== undefined) p.size = f.size;
  if (f.limit !== undefined) p.limit = f.limit;
  return p;
}

export function useIncidents(filters: IncidentFilters = {}) {
  return useQuery({
    queryKey: ['incidents', filters],
    queryFn: async () => {
      const { data } = await api.get<PagedResponse<Incident>>('/incidents', {
        params: filterParams(filters),
      });
      return data;
    },
  });
}

export function useReportIncident() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Incident>) => {
      const { data } = await api.post<Incident>('/incidents', payload);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['incidents'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useUpdateStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const { data } = await api.patch<Incident>(`/incidents/${id}/status`, { status });
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['incidents'] }),
  });
}

export function useStats(city: string | undefined, period: string) {
  return useQuery({
    queryKey: ['analytics', 'stats', city ?? 'ALL', period],
    queryFn: async () => {
      const { data } = await api.get<StatsResponse>('/analytics/stats', {
        params: { ...(city ? { city } : {}), period },
      });
      return data;
    },
    // No refetch timer: updates arrive over WebSocket (/topic/stats/*).
  });
}

export function useHeatmap(city?: string) {
  return useQuery({
    queryKey: ['analytics', 'heatmap', city ?? 'ALL'],
    queryFn: async () => {
      const { data } = await api.get<HeatmapCollection>('/analytics/heatmap', {
        params: city ? { city } : {},
      });
      return data;
    },
  });
}

export function useTrending() {
  return useQuery({
    queryKey: ['analytics', 'trending'],
    queryFn: async () => {
      const { data } = await api.get<TrendingZone[]>('/analytics/trending');
      return data;
    },
    // No refetch timer: updates arrive over WebSocket (/topic/trending).
  });
}
