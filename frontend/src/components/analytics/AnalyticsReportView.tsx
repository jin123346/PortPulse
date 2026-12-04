import { TriangleAlert } from 'lucide-react'
import type { AnalyticsReport, DateRange, Movements, RankingType } from '../../api/analytics'
import { fmt, offsetDate, pct } from '../../utils/format'
import { DataView, EmptyState, Metric, Section } from '../common/DataView'
import { SortableTable } from '../common/SortableTable'
import { Chart } from '../charts/Chart'
import type { UseQueryResult } from '@tanstack/react-query'
import type { TooltipComponentOption } from 'echarts/components'

const fields: Record<RankingType, keyof Movements> = { ARRIVAL: 'arrivals', DEPARTURES: 'departures', TOTAL: 'totalMovements' }
const labels = { arrivals: '입항', departures: '출항', totalMovements: '전체 입출항' }
const range = ({ startDate, endDate }: DateRange) => `${startDate} ~ ${endDate}`
const daysInRange = ({ startDate, endDate }: DateRange) =>
  (Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86400000 + 1
const coveragePercent = new Intl.NumberFormat('ko-KR', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 })

const trendTooltip: TooltipComponentOption = {
  trigger: 'axis',
  renderMode: 'richText',
  confine: true,
  formatter: (input) => {
    const points = Array.isArray(input) ? input : [input]
    return [
      points[0]?.name,
      ...points.map(({ seriesName, value }) => `${seriesName}  ${typeof value === 'number' ? `${fmt(value)}건` : '데이터 미제공'}`),
    ].join('\n')
  },
}

function trendSeries(name: string, dates: string[], rows: AnalyticsReport['daily'], field: keyof Movements) {
  const values = new Map(rows.map((row) => [row.date, row[field]]))
  return { name, type: 'line', connectNulls: false, data: dates.map((date) => values.get(date) ?? null) }
}

function Report({ report, ranking }: { report: AnalyticsReport; ranking: RankingType }) {
  const { totals, requested, coverage, observedDays, daily, ports, portDaily, comparison } = report
  const field = fields[ranking]
  const top = [...ports].sort((a, b) => (b[field] ?? -1) - (a[field] ?? -1)).slice(0, 10)
  const requestedDays = daysInRange(requested)
  const missingDays = requestedDays - observedDays
  const coverageLabel = coveragePercent.format(observedDays / requestedDays)
  const previousRequestedDays = daysInRange(comparison.period)
  const incompleteComparison = observedDays < requestedDays || comparison.observedDays < previousRequestedDays
  // One category for each calendar date keeps spacing exact and makes missing dates hoverable.
  const dates = Array.from({ length: requestedDays }, (_, index) => offsetDate(requested.startDate, index))
  const portLabel = (port: { portCode: string; portName: string }) => port.portName === port.portCode ? port.portCode : `${port.portName} (${port.portCode})`
  return <>
    <div className="metrics">
      <Metric label="총 입항 건수" value={fmt(totals?.arrivals)} />
      <Metric label="총 출항 건수" value={fmt(totals?.departures)} />
      <Metric label="전체 입출항 건수" value={fmt(totals?.totalMovements)} note="입항 건수 + 출항 건수" />
      <Metric label="일평균 입항" value={fmt(totals?.averageDailyArrivals)} />
      <Metric label="일평균 출항" value={fmt(totals?.averageDailyDepartures)} />
      <Metric label="실제 데이터 제공 기간" value={coverage ? range(coverage) : '—'} />
    </div>
    <Section title="데이터 제공 현황">
      <p className="section-note">조회 기간 {range(requested)}</p>
      <dl className="coverage-days">
        <div><dt>조회 일수</dt><dd>{requestedDays}일</dd></div>
        <div><dt>제공 일수</dt><dd>{observedDays}일</dd></div>
        <div><dt>미제공 일수</dt><dd>{missingDays}일</dd></div>
      </dl>
      <div className="section-head coverage-rate"><strong>날짜 기준 데이터 충족률</strong><strong>{coverageLabel}</strong></div>
      <progress className="coverage-progress" value={observedDays} max={requestedDays}
        aria-label="날짜 기준 데이터 충족률" aria-valuetext={`${coverageLabel}, ${requestedDays}일 중 ${observedDays}일 제공`} />
      {observedDays > 0 && missingDays > 0 && <p className="section-note coverage-warning">
        <TriangleAlert size={16} className="warning-text" aria-hidden="true" />
        <span>일부 기간의 데이터가 제공되지 않았습니다. 통계 결과 해석에 유의해 주세요.</span>
      </p>}
      <p className="section-note">항만별 데이터 완전성은 별도 기준입니다.</p>
    </Section>
    {observedDays === 0 ? <EmptyState>조회 기간에 제공 가능한 데이터가 없습니다.</EmptyState> : <><div className="split-grid">
      <Section title="날짜별 입출항 추이"><Chart label="날짜별 입출항 추이" option={{
        legend: { top: 0, textStyle: { color: '#8293ad' } }, grid: { top: 38, left: 12, right: 12, bottom: 16 },
        tooltip: trendTooltip,
        xAxis: { type: 'category', data: dates }, yAxis: { minInterval: 1 },
        series: (['arrivals', 'departures'] as const).map((key) => trendSeries(labels[key], dates, daily, key)),
      }} /></Section>
      <Section title="항만별 순위" extra={<small>{labels[field]} 기준</small>}>{top.length ? <Chart label="항만별 순위" option={{
        grid: { top: 12, left: 12, right: 12, bottom: 12 },
        xAxis: { minInterval: 1 }, yAxis: { type: 'category', inverse: true, data: top.map(portLabel) },
        series: [{ name: labels[field], type: 'bar', data: top.map((row) => row[field]) }],
      }} /> : <EmptyState />}</Section>
      <Section title="입항·출항 구성">{totals.totalMovements != null && totals.totalMovements > 0 ? <Chart label="입항·출항 구성" option={{
        tooltip: { trigger: 'item', renderMode: 'richText' },
        series: [{ type: 'pie', radius: ['35%', '64%'], data: [{ name: '입항', value: totals.arrivals }, { name: '출항', value: totals.departures }] }],
      }} /> : <EmptyState />}</Section>
      <Section title="항만별 추이 비교">{portDaily.length > 0 ? <Chart label="항만별 입출항 추이 비교" option={{
        legend: { top: 0, type: 'scroll', textStyle: { color: '#8293ad' } }, grid: { top: 40, left: 12, right: 12, bottom: 16 },
        tooltip: trendTooltip,
        xAxis: { type: 'category', data: dates }, yAxis: { minInterval: 1 },
        series: portDaily.map((port) => trendSeries(portLabel(port), dates, port.days, field)),
      }} /> : <EmptyState />}</Section>
    </div>
    <Section title="항만별 기간 집계"><SortableTable key={ranking} rows={ports} rowKey={(row) => row.portCode} initial={ranking === 'ARRIVAL' ? 1 : ranking === 'DEPARTURES' ? 2 : 3} columns={[
      { label: '항만', value: portLabel },
      { label: '입항', value: (row) => row.arrivals, descending: true },
      { label: '출항', value: (row) => row.departures, descending: true },
      { label: '전체 입출항', value: (row) => row.totalMovements, descending: true },
    ]} /></Section></>}
    <Section title="이전 동일 기간 대비" extra={<small>{range(comparison.period)}</small>}>
      {incompleteComparison && <p className="notice warning">현재 {observedDays}/{requestedDays}일 · 이전 {comparison.observedDays}/{previousRequestedDays}일 관측. 누락일이 있어 증감률 해석에 주의가 필요합니다.</p>}
      {observedDays > 0 && comparison.observedDays > 0 ? <div className="metrics">
      <Metric label="입항" value={pct(comparison.arrivalsPct)} /><Metric label="출항" value={pct(comparison.departuresPct)} /><Metric label="전체 입출항" value={pct(comparison.totalMovementsPct)} />
    </div> : <EmptyState>두 기간의 데이터를 비교할 수 없습니다.</EmptyState>}</Section>
  </>
}

export function AnalyticsReportView({ query, ranking }: { query: UseQueryResult<AnalyticsReport>; ranking: RankingType }) {
  return <DataView query={query}>{(report) => <Report ranking={ranking} report={report} />}</DataView>
}
