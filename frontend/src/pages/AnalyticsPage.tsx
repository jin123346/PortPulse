import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { analyticsQuery } from '../api/analytics'
import type { AnalyticsRequest, RankingType } from '../api/analytics'
import { dailyQuery } from '../api/dashboard'
import { AnalyticsReportView } from '../components/analytics/AnalyticsReportView'
import { DataView, EmptyState, Section } from '../components/common/DataView'
import { kstDate, offsetDate } from '../utils/format'

const presets = [{ label: '최근 7일', days: 7 }, { label: '최근 30일', days: 30 }, { label: '최근 90일', days: 90 }, { label: '최근 1년', days: 365 }]
const rankings: { label: string; value: RankingType }[] = [{ label: '입항 기준', value: 'ARRIVAL' }, { label: '출항 기준', value: 'DEPARTURES' }, { label: '전체 입출항 기준', value: 'TOTAL' }]

function criteria(endDate: string, days = 7): AnalyticsRequest {
  return { startDate: offsetDate(endDate, 1 - days), endDate, portCodes: [], rankingType: 'TOTAL' }
}

function AnalyticsFilters({ anchor, ports, onSearch, onReset }: { anchor: string; ports: { portCode: string; portName: string | null }[]; onSearch: (value: AnalyticsRequest) => void; onReset: () => void }) {
  const [draft, setDraft] = useState(() => criteria(anchor))
  const [preset, setPreset] = useState(7)
  const [invalid, setInvalid] = useState('')
  return <form onSubmit={(event) => {
    event.preventDefault()
    if (!draft.startDate || !draft.endDate || draft.startDate > draft.endDate) {
      setInvalid('시작일과 종료일을 확인해 주세요.')
      return
    }
    if (draft.endDate > offsetDate(draft.startDate, 364)) {
      setInvalid('조회 기간은 최대 365일입니다.')
      return
    }
    setInvalid('')
    onSearch(draft)
  }}>
    <div className="filters table-filters">
      {presets.map(({ label, days }) => <button key={days} type="button" aria-pressed={preset === days} onClick={() => {
        const { startDate, endDate } = criteria(anchor, days)
        setPreset(days); setDraft({ ...draft, startDate, endDate }); setInvalid('')
      }}>{label}</button>)}
      <button type="button" aria-pressed={preset === 0} onClick={() => { setPreset(0); document.getElementById('analytics-start')?.focus() }}>사용자 지정</button>
    </div>
    <div className="filters">
      <label>시작일<input id="analytics-start" type="date" required value={draft.startDate} onChange={(event) => { setPreset(0); setDraft({ ...draft, startDate: event.target.value }) }} /></label>
      <label>종료일<input type="date" required value={draft.endDate} onChange={(event) => { setPreset(0); setDraft({ ...draft, endDate: event.target.value }) }} /></label>
      <label>항만<select value={draft.portCodes.length > 1 ? 'multiple' : draft.portCodes[0] ?? ''} onChange={(event) => setDraft({ ...draft, portCodes: event.target.value ? [event.target.value] : [] })}>
        <option value="">전체 항만</option>{draft.portCodes.length > 1 && <option value="multiple" disabled>{draft.portCodes.length}개 항만</option>}{ports.map((port) => <option key={port.portCode} value={port.portCode}>{port.portName || port.portCode}</option>)}
      </select></label>
      <label>집계 기준<select value={draft.rankingType} onChange={(event) => setDraft({ ...draft, rankingType: event.target.value as RankingType })}>
        {rankings.map(({ label, value }) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <button className="primary">조회</button>
      <button type="button" onClick={() => { setDraft(criteria(anchor)); setPreset(7); setInvalid(''); onReset() }}>초기화</button>
    </div>
    {ports.length > 1 && <details className="port-compare"><summary>복수 항만 선택</summary>
      <div className="port-options">{ports.map((port) => <label key={port.portCode}><input type="checkbox" checked={draft.portCodes.includes(port.portCode)} onChange={(event) => setDraft({
        ...draft, portCodes: event.target.checked ? [...draft.portCodes, port.portCode] : draft.portCodes.filter((code) => code !== port.portCode),
      })} />{port.portName || port.portCode}</label>)}</div>
    </details>}
    {invalid && <p className="notice error" role="alert">{invalid}</p>}
  </form>
}

export function AnalyticsPage() {
  const catalog = useQuery(dailyQuery())
  const [submitted, setSubmitted] = useState<AnalyticsRequest | null>(null)
  const report = useQuery(analyticsQuery(submitted))
  const anchor = catalog.data?.[0]?.kpiDate ?? kstDate()
  const search = (value: AnalyticsRequest) => {
    const next = { ...value, portCodes: [...value.portCodes].sort() }
    if (submitted && JSON.stringify(submitted) === JSON.stringify(next)) {
      if (!report.isFetching) void report.refetch()
      return
    }
    setSubmitted(next)
  }
  return <>
    <h1>기간별 통계</h1>
    <Section title="조회 조건">
      {catalog.isPending || catalog.isError ? <DataView query={catalog}>{() => null}</DataView> : null}
      <AnalyticsFilters key={anchor} anchor={anchor} ports={catalog.data ?? []} onSearch={search} onReset={() => setSubmitted(null)} />
    </Section>
    {submitted ? <AnalyticsReportView query={report} ranking={submitted.rankingType} /> : <EmptyState>조회 조건을 선택하고 조회를 눌러 주세요.</EmptyState>}
  </>
}
