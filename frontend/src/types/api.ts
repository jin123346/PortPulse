type Numeric = number | null
type Text = string | null

export interface DailyKpi {
  portCode: string
  portName: Text
  regionKey: Text
  kpiDate: string
  arrivals: Numeric
  departures: Numeric
  arrivalsWithTonnage: Numeric
  avgGrossTonnage: Numeric
  sumGrossTonnage: Numeric
  arrivalsAvg7d: Numeric
  departuresAvg7d: Numeric
  avgGrossTonnage7d: Numeric
  arrivalsChgPct7d: Numeric
  departuresChgPct7d: Numeric
  avgGrossTonnageChgPct7d: Numeric
  arrivalsZscore: Numeric
  departuresZscore: Numeric
  historyDays: Numeric
  isCompleteDay: boolean | null
  isAnomaly: boolean | null
  anomalyReason: Text
  refreshedAt: Text
  dayOfWeek: Numeric
  isWeekend: boolean | null
  isHoliday: boolean | null
  holidayName: Text
  lyDate: Text
  lyHolidayName: Text
  arrivalsLy: Numeric
  departuresLy: Numeric
  arrivalsYoyPct: Numeric
  departuresYoyPct: Numeric
}

export interface ShipCall {
  shipCallId: number
  shipCallRawId: number
  portCode: string
  portName: Text
  etryptYear: Text
  etryptCo: Text
  vesselName: Text
  clsgn: Text
  vesselKindName: Text
  vesselKindCd: Text
  grossTonnage: Numeric
  ibobprtNm: Text
  arrivalDt: Text
  arrivalSource: Text
  departureDt: Text
  departureSource: Text
  nextArrivalDt: Text
  nextPortName: Text
  stayMinutes: Numeric
  lastControlEvent: Text
  lastControlEventDt: Text
  lastFacilityCode: Text
  lastFacilitySubCode: Text
  lastFacilityName: Text
  controlMatchPriority: Numeric
  suspectedDuplicate: boolean | null
  duplicateOfShipCallRawId: Numeric
  updatedAt: Text
}

export interface PortDetail {
  kpi: DailyKpi | null
  arrivalShips: ShipCall[]
  departureShips: ShipCall[]
}

export interface HourlyOccupancy {
  hourTs: string
  ships: number
  unknownDeparture: number
}

export interface ControlEvent {
  eventSeq: number
  eventCode: Text
  eventName: Text
  eventDt: Text
  facilityName: Text
  minutesToNext: Numeric
  isLastEvent: boolean | null
}

export interface MonitoringResponse {
  status: string
  warnings: string[]
  summary: {
    shipCalls: Numeric
    duplicateRows: Numeric
    unmatchedExpected: Numeric
    matchPct: Numeric
    rawEvents: Numeric
    factEvents: Numeric
    firstDate: Text
    lastDate: Text
    martDays: Numeric
    martArrivals: Numeric
    factArrivals: Numeric
    anomalies14d: Numeric
    missingDays: Numeric
  }
}

export type PipelineMode = 'ALL' | 'SHIP_CALL' | 'CONTROL'
export type PipelineRunRequest = { mode: PipelineMode } & (
  { runId: number } | { startDate: string; endDate: string; portCode: Text; dateType: 'I' | 'O' | null }
)
export interface PipelineRun {
  runId: number
  pipelineName: string
  runKey: string
  status: string
  startDate: Text
  endDate: Text
  startedAt: Text
  finishedAt: Text
  errorMessage: Text
  triggerSource: Text
}

export interface ChatResponse {
  conversationId: string
  message: string
  toolUsed: Text
  executionTimeMs: number
}
