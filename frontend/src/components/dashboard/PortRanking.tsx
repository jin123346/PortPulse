import type { DailyKpi } from '../../types/api'
import { Chart } from '../charts/Chart'
import { EmptyState } from '../common/DataView'

export function PortRanking({ rows, onPort }: { rows: DailyKpi[]; onPort: (code: string) => void }) {
  const top = [...rows].sort((a, b) => (b.arrivals ?? 0) - (a.arrivals ?? 0) || (b.departures ?? 0) - (a.departures ?? 0)).slice(0, 10)
  if (!top.length) return <EmptyState />
  return <Chart label="입항 기준 상위 10개 항만 입출항 건수" onSelect={(index) => onPort(top[index].portCode)} option={{
    legend: { top: 0, textStyle: { color: '#8293ad' } },
    grid: { left: 8, right: 28, top: 40, bottom: 16, outerBoundsMode: 'same' },
    yAxis: { type: 'category', inverse: true, data: top.map((row) => row.portName || row.portCode) },
    xAxis: { type: 'value', minInterval: 1, splitLine: { lineStyle: { color: '#8293ad33' } } },
    series: [
      { name: '입항', type: 'bar', data: top.map((row) => row.arrivals), barMaxWidth: 12 },
      { name: '출항', type: 'bar', data: top.map((row) => row.departures), barMaxWidth: 12 },
    ],
  }} />
}
