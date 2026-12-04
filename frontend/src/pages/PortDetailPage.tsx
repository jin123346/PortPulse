import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { dailyQuery, portQuery } from '../api/dashboard'
import { DataView, EmptyState, Metric, Section } from '../components/common/DataView'
import { DateSelector } from '../components/dashboard/DailyFilters'
import { HourlyOccupancy } from '../components/dashboard/HourlyOccupancy'
import { ShipCalls } from '../components/dashboard/ShipCalls'
import { fmt, pct } from '../utils/format'

export function PortDetailPage() {
  const [params, setParams] = useSearchParams()
  const date = params.get('date') ?? ''
  const daily = useQuery(dailyQuery(date))
  const rows = daily.data ?? []
  const code = params.get('port') || rows[0]?.portCode || ''
  const resolved = date || rows[0]?.kpiDate || ''
  const detail = useQuery({ ...portQuery(code, resolved), enabled: Boolean(code && resolved) })
  const change = (port: string, nextDate: string) => {
    const next = new URLSearchParams()
    if (port) next.set('port', port)
    if (nextDate) next.set('date', nextDate)
    if (next.toString() === params.toString()) {
      void daily.refetch()
      if (code && resolved) void detail.refetch()
    } else setParams(next)
  }

  return <>
    <div className="page-head"><h1>항만 상세</h1><DateSelector key={date + resolved} date={date} resolved={resolved} change={(next) => change(code, next)} /></div>
    <Section title="항만 선택"><DataView query={daily}>{(ports) => <div className="filters">
      <label>항만<select value={code} onChange={(event) => change(event.target.value, date)} disabled={!ports.length}>
        {!ports.some((row) => row.portCode === code) && <option value={code}>{code || '조회 가능한 항만 없음'}</option>}
        {ports.map((port) => <option key={port.portCode} value={port.portCode}>{port.portName ?? port.portCode} ({port.portCode})</option>)}
      </select></label>
    </div>}</DataView></Section>
    {code && resolved ? <DataView query={detail}>{({ kpi, arrivalShips, departureShips }) => {
      if (!kpi) return <EmptyState>이 날짜의 항만 KPI가 없습니다.</EmptyState>
      return <>
        <Section title={kpi.portName || kpi.portCode} extra={<small>{kpi.kpiDate} · {kpi.isCompleteDay === false ? '수집 중' : '수집 완료'}</small>}>
          {kpi.isAnomaly && <p className="notice warning">이상 징후 {kpi.anomalyReason}</p>}
          <div className="metrics">
            <Metric label="입항" value={fmt(kpi.arrivals)} note={`목록 ${fmt(arrivalShips.length)}척${kpi.arrivals != null && kpi.arrivals !== arrivalShips.length ? ' · KPI와 다름' : ''}`} />
            <Metric label="출항" value={fmt(kpi.departures)} note={`목록 ${fmt(departureShips.length)}척${kpi.departures != null && kpi.departures !== departureShips.length ? ' · KPI와 다름' : ''}`} />
            <Metric label="입항 7일 대비" value={pct(kpi.arrivalsChgPct7d)} note={`7일 평균 ${fmt(kpi.arrivalsAvg7d)} · z-score ${fmt(kpi.arrivalsZscore)}`} />
            <Metric label="출항 7일 대비" value={pct(kpi.departuresChgPct7d)} note={`7일 평균 ${fmt(kpi.departuresAvg7d)} · z-score ${fmt(kpi.departuresZscore)}`} />
            <Metric label="입항 총톤수" value={fmt(kpi.sumGrossTonnage)} note={`톤수 제공 ${fmt(kpi.arrivalsWithTonnage)}건`} />
            <Metric label="평균 총톤수" value={fmt(kpi.avgGrossTonnage)} note={`7일 평균 ${fmt(kpi.avgGrossTonnage7d)} · ${pct(kpi.avgGrossTonnageChgPct7d)}`} />
            <Metric label="전년 동기 입항 대비" value={pct(kpi.arrivalsYoyPct)} note={`${kpi.lyDate ?? '—'} ${kpi.lyHolidayName ?? ''} · ${fmt(kpi.arrivalsLy)}건`} />
            <Metric label="전년 동기 출항 대비" value={pct(kpi.departuresYoyPct)} note={`${kpi.lyDate ?? '—'} ${kpi.lyHolidayName ?? ''} · ${fmt(kpi.departuresLy)}건`} />
          </div>
        </Section>
        <HourlyOccupancy code={code} date={kpi.kpiDate} />
        <Section title="입출항 선박"><ShipCalls key={`${code}:${kpi.kpiDate}`} arrivals={arrivalShips} departures={departureShips} /></Section>
      </>
    }}</DataView> : daily.isSuccess && <EmptyState>조회 가능한 항만 KPI가 없습니다.</EmptyState>}
  </>
}
