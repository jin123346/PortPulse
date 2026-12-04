import { useQuery } from '@tanstack/react-query'
import { occupancyQuery } from '../../api/dashboard'
import { fmt, kstDate, kstHour } from '../../utils/format'
import type { HourlyOccupancy as Row } from '../../types/api'
import { Chart } from '../charts/Chart'
import { DataView, EmptyState, Section } from '../common/DataView'

const hour = (row: Row, index: number) => row.hourTs ? Number(row.hourTs.slice(11, 13)) : index

export function HourlyOccupancy({ code, date }: { code: string; date: string }) {
  const query = useQuery(occupancyQuery(code, date))
  return <Section title="시간대별 항내 선박">
    <DataView query={query}>{(rows) => {
      if (!rows.length) return <EmptyState />
      const peak = rows.reduce((best, row, index) => row.ships > rows[best].ships ? index : best, 0)
      const today = date === kstDate()
      const current = kstHour()
      const values = (field: 'ships' | 'unknownDeparture') => rows.map((row, index) => ({
        value: row[field],
        itemStyle: { opacity: today && hour(row, index) > current ? 0.42 : 1 },
      }))
      return <>
        <p className="section-note">최다 체류 {hour(rows[peak], peak)}시 · {fmt(rows[peak].ships)}척</p>
        <Chart label="시간대별 항내 선박 및 출항 미확인 척수" option={{
          legend: { top: 0, textStyle: { color: '#8293ad' } },
          grid: { top: 40, bottom: 18, left: 8, right: 14 },
          xAxis: { type: 'category', data: rows.map((row, index) => `${hour(row, index)}시`), axisLabel: { interval: 2 } },
          yAxis: { minInterval: 1, splitLine: { lineStyle: { color: '#8293ad33' } } },
          color: ['#3482eb', '#8796aa'],
          series: [
            { name: '항내 선박', type: 'bar', stack: 'occupancy', data: values('ships') },
            { name: '출항 미확인', type: 'bar', stack: 'occupancy', data: values('unknownDeparture') },
          ],
        }} />
        <p className="section-note">매 정각 신고 기준 추정치이며 선석·묘박지를 포함합니다. 출항 미확인은 최다 체류 집계에서 제외합니다.{today && ' 현재 시각 이후는 신고된 출항 예정 기준입니다.'}</p>
        <details><summary>시간별 수치</summary><div className="table-scroll"><table><thead><tr><th>시각</th><th>항내 선박</th><th>출항 미확인</th></tr></thead><tbody>
          {rows.map((row, index) => <tr key={row.hourTs || index}><td>{hour(row, index)}시 {today && hour(row, index) === current ? '· 현재' : today && hour(row, index) > current ? '· 예정' : ''}</td><td>{fmt(row.ships)}</td><td>{fmt(row.unknownDeparture)}</td></tr>)}
        </tbody></table></div></details>
      </>
    }}</DataView>
  </Section>
}
