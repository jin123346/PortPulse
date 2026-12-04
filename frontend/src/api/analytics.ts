import { queryOptions, skipToken } from '@tanstack/react-query'
import { request } from './client'

export type RankingType = 'ARRIVAL' | 'DEPARTURES' | 'TOTAL'
export interface AnalyticsRequest {
  startDate: string
  endDate: string
  portCodes: string[]
  rankingType: RankingType
}

export interface Movements {
  arrivals: number | null
  departures: number | null
  totalMovements: number | null
}
export interface DateRange { startDate: string; endDate: string }
export interface AnalyticsReport {
  requested: DateRange
  coverage: DateRange | null
  observedDays: number
  totals: Movements & { averageDailyArrivals: number | null; averageDailyDepartures: number | null }
  daily: ({ date: string } & Movements)[]
  ports: ({ portCode: string; portName: string } & Movements)[]
  portDaily: { portCode: string; portName: string; days: ({ date: string } & Movements)[] }[]
  comparison: { period: DateRange; observedDays: number; arrivalsPct: number | null; departuresPct: number | null; totalMovementsPct: number | null }
}

interface MovementResponse {
  totalArrivals: number | null
  totalDepartures: number | null
  totalMovements: number | null
}

interface SummaryResponse extends MovementResponse {
  actualStartDate: string | null
  actualEndDate: string | null
  dataDays: number
  avgDailyArrivals: number | null
  avgDailyDepartures: number | null
}

interface DailyTrendResponse extends MovementResponse { kpiDate: string }
interface PortIdentity { portCode: string; portName: string | null }

interface PeriodResponse extends DateRange {
  portCodes: string[] | null
  rankingType: RankingType
  summary: SummaryResponse
  dailyTrend: DailyTrendResponse[]
  portStats: (PortIdentity & MovementResponse)[]
  portDailyTrend: (PortIdentity & DailyTrendResponse)[]
  periodComparison: {
    previousStartDate: string
    previousEndDate: string
    previous: SummaryResponse
    arrivalsChangePct: number | null
    departuresChangePct: number | null
    movementsChangePct: number | null
  }
}

const movements = (row: MovementResponse): Movements => ({
  arrivals: row.totalArrivals,
  departures: row.totalDepartures,
  totalMovements: row.totalMovements,
})

async function fetchPeriod(criteria: AnalyticsRequest, signal: AbortSignal): Promise<AnalyticsReport> {
  const { startDate, endDate, rankingType, portCodes } = criteria
  const params = new URLSearchParams({ startDate, endDate, rankingType })
  for (const code of portCodes) params.append('portCodes', code)
  const response = await request<PeriodResponse>(`/api/analytics/period?${params}`, { signal })
  const { summary, periodComparison } = response
  const grouped = new Map<string, AnalyticsReport['portDaily'][number]>()
  for (const row of response.portDailyTrend) {
    let port = grouped.get(row.portCode)
    if (!port) {
      port = { portCode: row.portCode, portName: row.portName || row.portCode, days: [] }
      grouped.set(row.portCode, port)
    }
    port.days.push({ date: row.kpiDate, ...movements(row) })
  }
  return {
    requested: { startDate: response.startDate, endDate: response.endDate },
    coverage: summary.actualStartDate && summary.actualEndDate
      ? { startDate: summary.actualStartDate, endDate: summary.actualEndDate }
      : null,
    observedDays: summary.dataDays,
    totals: { ...movements(summary), averageDailyArrivals: summary.avgDailyArrivals, averageDailyDepartures: summary.avgDailyDepartures },
    daily: response.dailyTrend.map((row) => ({ date: row.kpiDate, ...movements(row) })),
    ports: response.portStats.map((row) => ({ portCode: row.portCode, portName: row.portName || row.portCode, ...movements(row) })),
    portDaily: [...grouped.values()],
    comparison: {
      period: { startDate: periodComparison.previousStartDate, endDate: periodComparison.previousEndDate },
      arrivalsPct: periodComparison.arrivalsChangePct,
      departuresPct: periodComparison.departuresChangePct,
      totalMovementsPct: periodComparison.movementsChangePct,
      observedDays: periodComparison.previous.dataDays,
    },
  }
}

export const analyticsQuery = (criteria: AnalyticsRequest | null) => queryOptions({
  queryKey: ['analytics', criteria],
  queryFn: criteria ? ({ signal }) => fetchPeriod(criteria, signal) : skipToken,
})

