import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { pipelineQuery, startPipeline } from '../../api/dashboard'
import type { PipelineMode } from '../../types/api'
import { dateTime, kstDate, offsetDate } from '../../utils/format'
import { DataView, EmptyState, Section } from '../common/DataView'

const modes: Record<string, PipelineMode> = { PORT_DATA_PIPELINE: 'ALL', SHIP_CALL_PIPELINE: 'SHIP_CALL', CONTROL_EVENT_PIPELINE: 'CONTROL' }
const statuses: Record<string, string> = { RUNNING: '실행 중', FAILED: '실패', SUCCESS: '성공', PARTIAL_SUCCESS: '부분 성공' }
const sources: Record<string, string> = { AIRFLOW: 'Airflow', MANUAL: '수동', SCHEDULER: '스케줄러' }

export function Pipeline() {
  const [initialDate] = useState(() => offsetDate(kstDate(), -1))
  const [mode, setMode] = useState<PipelineMode>('ALL')
  const [start, setStart] = useState(initialDate)
  const [end, setEnd] = useState(initialDate)
  const [port, setPort] = useState('')
  const [dateType, setDateType] = useState<'I' | 'O'>('I')
  const [validation, setValidation] = useState('')
  const client = useQueryClient()
  const query = useQuery(pipelineQuery)
  const wasRunning = useRef(false)
  const [pollUntil, setPollUntil] = useState(0)
  const mutation = useMutation({ mutationFn: startPipeline, onSuccess: () => setPollUntil(Date.now() + 60000) })
  useEffect(() => {
    if (!pollUntil) return
    const timer = window.setInterval(() => {
      if (Date.now() >= pollUntil) { setPollUntil(0); return }
      void client.invalidateQueries({ queryKey: pipelineQuery.queryKey })
    }, 2500)
    return () => window.clearInterval(timer)
  }, [client, pollUntil])
  useEffect(() => {
    if (!query.data) return
    const running = query.data.some((run) => run.status === 'RUNNING')
    if (wasRunning.current && !running) {
      for (const key of ['daily', 'port', 'hourly', 'monitoring']) void client.invalidateQueries({ queryKey: [key] })
    }
    wasRunning.current = running
  }, [client, query.data])

  return <Section title="수집 파이프라인">
    <form className="filters" onSubmit={(event) => {
      event.preventDefault()
      const finish = end || start
      if (!start || finish < start || (port.trim() && !/^\d{3}$/.test(port.trim()))) {
        mutation.reset()
        setValidation('조회 기간과 세 자리 항만 코드를 확인해 주세요.')
        return
      }
      setValidation('')
      mutation.mutate({ mode, startDate: start.replaceAll('-', ''), endDate: finish.replaceAll('-', ''), portCode: port.trim() || null, dateType: mode === 'CONTROL' ? null : dateType })
    }}>
      <label>수집 대상<select value={mode} onChange={(event) => setMode(event.target.value as PipelineMode)}><option value="ALL">전체</option><option value="SHIP_CALL">입출항</option><option value="CONTROL">관제</option></select></label>
      <label>날짜 기준<select value={dateType} disabled={mode === 'CONTROL'} onChange={(event) => setDateType(event.target.value as 'I' | 'O')}><option value="I">입항</option><option value="O">출항</option></select></label>
      <label>시작일<input type="date" required value={start} onChange={(event) => setStart(event.target.value)} /></label>
      <label>종료일<input type="date" min={start} value={end} onChange={(event) => setEnd(event.target.value)} /></label>
      <label>항만 코드<input inputMode="numeric" maxLength={3} placeholder="전체" size={5} value={port} onChange={(event) => setPort(event.target.value)} /></label>
      <button className="primary" disabled={mutation.isPending}>수집 실행</button>
    </form>
    {(validation || mutation.error) && <p role="alert" className="notice error">{validation || mutation.error?.message}</p>}
    {mutation.isPending && <p role="status">실행 요청 중…</p>}
    {mutation.isSuccess && <p role="status">{mutation.data.Message}</p>}
    <div className="section-head subhead"><h3>최근 실행 이력</h3><button onClick={() => void query.refetch()}>새로고침</button></div>
    <DataView query={query}>{(runs) => runs.length === 0 ? <EmptyState>실행 이력이 없습니다.</EmptyState> :
      <div className="table-scroll"><table><thead><tr><th>실행 ID</th><th>상태</th><th>수집 기간</th><th>실행 시각</th><th>작업</th></tr></thead>
      <tbody>{runs.map((run) => <tr key={run.runId} title={run.errorMessage ?? run.runKey}>
        <td>#{run.runId}</td><td><span className={`badge ${run.status === 'SUCCESS' ? 'good' : run.status === 'RUNNING' ? '' : 'warning'}`}>{statuses[run.status] || run.status}</span></td>
        <td>{run.startDate ?? '—'}{run.endDate && run.endDate !== run.startDate && ` ~ ${run.endDate}`}</td>
        <td>{dateTime(run.startedAt)} {run.triggerSource && <small>{sources[run.triggerSource] ?? run.triggerSource}</small>}</td>
        <td>{['FAILED', 'PARTIAL_SUCCESS'].includes(run.status) && <button disabled={mutation.isPending} onClick={() => {
          if (window.confirm(`#${run.runId} 실행을 같은 조건으로 재개할까요?`)) { setValidation(''); mutation.mutate({ runId: run.runId, mode: modes[run.pipelineName] ?? 'ALL' }) }
        }}>재실행</button>}</td>
      </tr>)}</tbody></table></div>
    }</DataView>
  </Section>
}
