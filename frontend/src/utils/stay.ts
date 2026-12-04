import type { ShipCall } from '../types/api'
import { minutes, timestamp } from './format'

export const stayLabels = { done: '완료', plan: '예정', live: '경과', gap: '출항 미확인', pre: '입항 예정', none: '정보 없음' }
const between = (start: number, end: number) => Math.max(0, Math.round((end - start) / 60000))

export function stay(ship: ShipCall, now: number) {
  const arrival = timestamp(ship.arrivalDt)
  const departure = timestamp(ship.departureDt)
  const next = timestamp(ship.nextArrivalDt)
  if (!Number.isFinite(arrival)) return { kind: 'none' } as const
  if (arrival > now) return { kind: 'pre' } as const
  if (!Number.isFinite(departure)) {
    if (next > arrival) return { kind: 'gap', duration: between(arrival, next), note: `${ship.nextPortName || '다음 항만'} 입항 전 출항` } as const
    return { kind: 'live', duration: between(arrival, now), note: '출항 정보 없음' } as const
  }
  const duration = ship.stayMinutes ?? between(arrival, departure)
  if (departure > now) return { kind: 'plan', duration, note: `현재 ${minutes(between(arrival, now))} 경과` } as const
  return { kind: 'done', duration } as const
}
