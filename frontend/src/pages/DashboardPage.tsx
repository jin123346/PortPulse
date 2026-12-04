import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { dailyQuery, monitoringQuery } from '../api/dashboard'
import { DataView, Metric, Section } from '../components/common/DataView'
import { SortableTable } from '../components/common/SortableTable'
import { DateSelector } from '../components/dashboard/DailyFilters'
import { Monitoring } from '../components/dashboard/Monitoring'
import { Pipeline } from '../components/dashboard/Pipeline'
import { PortRanking } from '../components/dashboard/PortRanking'
import { fmt, pct } from '../utils/format'
import type { DailyKpi } from '../types/api'

const status = (row: DailyKpi) => row.isAnomaly ? '이상 징후' : row.isCompleteDay === false ? '수집 중' : '정상'
const sum = (rows: DailyKpi[], field: 'arrivals' | 'departures' | 'arrivalsLy' | 'departuresLy') => {
  const values = rows.map((row) => row[field]).filter((value) => value !== null)
  return values.length ? fmt(values.reduce((total, value) => total + value, 0)) : '—'
}
export const portLink = (port: string, date: string) => `/ports?${new URLSearchParams({ port, date })}`

export function DashboardPage() {
  const [params, setParams] = useSearchParams()
  const date = params.get('date') ?? ''
  const navigate = useNavigate()
  const query = useQuery(dailyQuery(date))
  const quality = useQuery(monitoringQuery)
  const [search, setSearch] = useState('')
  const [region, setRegion] = useState('')
  const rows = query.data ?? []
  const day = rows[0]
  const changeDate = (next: string) => {
    if (next === date) void query.refetch()
    else setParams(next ? { date: next } : {})
  }
  const regions = [...new Set(rows.flatMap((row) => row.regionKey ? [row.regionKey] : []))].sort()
  const filtered = rows.filter((row) =>
    (!region || !regions.includes(region) || row.regionKey === region) &&
    `${row.portName ?? ''} ${row.portCode}`.toLowerCase().includes(search.trim().toLowerCase()))
  const anomalies = rows.filter((row) => row.isAnomaly)
  const link = (code: string) => portLink(code, day?.kpiDate || date)

  return <>
    <div className="page-head"><div><h1>항만 운영 현황</h1>{day && <p>{[day.isCompleteDay === false ? '수집 진행 중' : '수집 완료', day.holidayName || (day.isWeekend ? '주말' : '')].filter(Boolean).join(' · ')}</p>}</div>
      <DateSelector key={date + (day?.kpiDate ?? '')} date={date} resolved={day?.kpiDate} change={changeDate} /></div>
    <DataView query={query}>{() => <>
      <div className="metrics">
        <Metric label="일일 입항" value={sum(rows, 'arrivals')} note={rows.length ? `전년 동기 ${sum(rows, 'arrivalsLy')}건 · 비교 가능 항만 기준` : undefined} />
        <Metric label="일일 출항" value={sum(rows, 'departures')} note={rows.length ? `전년 동기 ${sum(rows, 'departuresLy')}건 · 비교 가능 항만 기준` : undefined} />
        <Metric label="이상 징후" value={rows.length ? `${anomalies.length}곳` : '—'} note={anomalies.length ? anomalies.slice(0, 3).map((row) => row.portName || row.portCode).join(', ') + (anomalies.length > 3 ? ' 외' : '') : rows.length ? '직전 28일 대비' : undefined} />
        <Metric label="데이터 품질" value={quality.isError ? '조회 실패' : quality.data?.status === 'OK' ? '정상' : quality.data ? `확인 필요 ${quality.data.warnings.length}건` : '—'} note={quality.data?.summary.matchPct != null ? `관제 매칭률 ${fmt(quality.data.summary.matchPct)}%` : undefined} />
      </div>
      <Section title="항만별 입출항 상위 10" extra={<small>입항 건수 기준</small>}><PortRanking rows={filtered} onPort={(code) => navigate(link(code))} /></Section>
      <Section title="항만별 KPI" extra={<small>{filtered.length} / {rows.length}개 항만</small>}>
        <div className="filters table-filters">
          <label>지역<select value={regions.includes(region) ? region : ''} onChange={(event) => setRegion(event.target.value)}><option value="">전체 지역</option>{regions.map((key) => <option key={key}>{key}</option>)}</select></label>
          <label>항만 검색<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="항만명 또는 코드" /></label>
        </div>
        <SortableTable rows={filtered} rowKey={(row) => row.portCode} initial={1} empty={rows.length ? '검색 조건에 맞는 항만이 없습니다.' : '이 날짜의 KPI가 없습니다.'} columns={[
          { label: '항만', value: (row) => row.portName || row.portCode, render: (row) => <Link to={link(row.portCode)}>{row.portName || row.portCode} <small>{row.portName ? row.portCode : ''}</small></Link> },
          { label: '입항', value: (row) => row.arrivals, render: (row) => fmt(row.arrivals), descending: true },
          { label: '입항 7일 대비', value: (row) => row.arrivalsChgPct7d, render: (row) => pct(row.arrivalsChgPct7d), descending: true },
          { label: '출항', value: (row) => row.departures, render: (row) => fmt(row.departures), descending: true },
          { label: '출항 7일 대비', value: (row) => row.departuresChgPct7d, render: (row) => pct(row.departuresChgPct7d), descending: true },
          { label: '전년 동기 입항 대비', value: (row) => row.arrivalsYoyPct, render: (row) => pct(row.arrivalsYoyPct), descending: true },
          { label: '상태', value: (row) => row.isAnomaly ? 2 : row.isCompleteDay === false ? 1 : 0, descending: true, render: (row) => <span title={row.anomalyReason ?? undefined} className={`badge ${row.isAnomaly ? 'warning' : row.isCompleteDay === false ? '' : 'good'}`}>{status(row)}</span> },
        ]} />
      </Section>
    </>}</DataView>
    <Pipeline />
    <Monitoring />
  </>
}
