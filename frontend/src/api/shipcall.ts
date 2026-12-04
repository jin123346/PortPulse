import { queryOptions } from '@tanstack/react-query'
import { request } from './client'
import type { ControlEvent, ShipCall } from '../types/api'

export const historyQuery = (callSign: string) => queryOptions({
  queryKey: ['ship-history', callSign],
  queryFn: ({ signal }) => request<ShipCall[]>(`/api/ships/${encodeURIComponent(callSign)}/calls?limit=20`, { signal }),
  enabled: Boolean(callSign),
})
export const eventsQuery = (id: number) => queryOptions({
  queryKey: ['ship-events', id],
  queryFn: ({ signal }) => request<ControlEvent[]>(`/api/ship-calls/${id}/events`, { signal }),
  enabled: id > 0,
})
