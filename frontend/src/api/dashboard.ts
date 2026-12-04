import { queryOptions } from '@tanstack/react-query'
import { jsonPost, request } from './client'
import type { DailyKpi, HourlyOccupancy, MonitoringResponse, PipelineRun, PipelineRunRequest, PortDetail } from '../types/api'

const dateParam = (date: string) => date ? `?date=${encodeURIComponent(date)}` : ''

export const dailyQuery = (date = '') => queryOptions({
  queryKey: ['daily', date],
  queryFn: ({ signal }) => request<DailyKpi[]>(`/api/kpi/daily${dateParam(date)}`, { signal }),
})
export const portQuery = (code: string, date: string) => queryOptions({
  queryKey: ['port', code, date],
  queryFn: ({ signal }) => request<PortDetail>(`/api/kpi/${encodeURIComponent(code)}/daily${dateParam(date)}`, { signal }),
  enabled: Boolean(code),
})
export const occupancyQuery = (code: string, date: string) => queryOptions({
  queryKey: ['hourly', code, date],
  queryFn: async ({ signal }) => {
    type Row = Partial<HourlyOccupancy> & { hour_ts?: string; unknown_departure?: number }
    const rows = await request<Row[]>(`/api/kpi/${encodeURIComponent(code)}/hourly${dateParam(date)}`, { signal })
    return rows.map((row): HourlyOccupancy => ({
      hourTs: row.hourTs ?? row.hour_ts ?? '',
      ships: row.ships ?? 0,
      unknownDeparture: row.unknownDeparture ?? row.unknown_departure ?? 0,
    }))
  },
  enabled: Boolean(code),
})
export const monitoringQuery = queryOptions({
  queryKey: ['monitoring'],
  queryFn: ({ signal }) => request<MonitoringResponse>('/api/monitoring/summary', { signal }),
})
export const pipelineQuery = queryOptions({
  queryKey: ['pipeline'],
  queryFn: ({ signal }) => request<PipelineRun[]>('/api/pipeline/runs?limit=10', { signal }),
  refetchInterval: ({ state }) => state.data?.some((run) => run.status === 'RUNNING') ? 5000 : false,
})
export const startPipeline = (body: PipelineRunRequest) =>
  request<{ Message: string }>('/api/pipeline/runs', jsonPost(body))
