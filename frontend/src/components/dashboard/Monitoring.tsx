import { useQuery } from '@tanstack/react-query'
import { monitoringQuery } from '../../api/dashboard'
import { DataView, Metric, Section } from '../common/DataView'
import { fmt } from '../../utils/format'

export function Monitoring() {
  const query = useQuery(monitoringQuery)
  return <Section title="데이터 품질 모니터링" extra={<button onClick={() => void query.refetch()}>새로고침</button>}>
    <DataView query={query}>{({ summary: s, warnings, status }) => <>
      <p className="section-note"><span className={status === 'OK' ? 'badge good' : 'badge warning'}>{status === 'OK' ? '정상' : `확인 필요 ${warnings.length}건`}</span> {s.firstDate && `MART ${s.firstDate} ~ ${s.lastDate ?? '—'} · ${fmt(s.martDays)}일`}</p>
      <div className="metrics monitoring-metrics">
        <Metric label="입출항 신고" value={fmt(s.shipCalls)} note={`중복 ${fmt(s.duplicateRows)}건`} />
        <Metric label="관제 매칭률" value={s.matchPct == null ? '—' : `${fmt(s.matchPct)}%`} note={`미매칭 ${fmt(s.unmatchedExpected)}건`} />
        <Metric label="관제 이벤트 RAW → FACT" value={`${fmt(s.rawEvents)} → ${fmt(s.factEvents)}`} note={s.rawEvents == null || s.factEvents == null ? undefined : s.rawEvents === s.factEvents ? '일치' : '불일치'} />
        <Metric label="입항 합계 FACT → MART" value={`${fmt(s.factArrivals)} → ${fmt(s.martArrivals)}`} note={s.factArrivals == null || s.martArrivals == null ? undefined : s.factArrivals === s.martArrivals ? '일치' : '불일치'} />
        <Metric label="MART 누락일" value={fmt(s.missingDays)} />
        <Metric label="최근 14일 이상 징후" value={fmt(s.anomalies14d)} note="항만 × 날짜 기준" />
      </div>
      {warnings.length > 0 && <ul className="notice warning">{warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>}
    </>}</DataView>
  </Section>
}
