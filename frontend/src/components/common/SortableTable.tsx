import { useState } from 'react'
import type { Key, ReactNode } from 'react'
import { EmptyState } from './DataView'

type CellValue = string | number | null | undefined
export interface Column<T> {
  label: string
  value: (row: T) => CellValue
  render?: (row: T) => ReactNode
  descending?: boolean
}

function compare(a: CellValue, b: CellValue, descending: boolean) {
  const missing = (value: CellValue) => value == null || value === '' || Number.isNaN(value)
  if (missing(a)) return missing(b) ? 0 : 1
  if (missing(b)) return -1
  const result = typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'ko', { numeric: true })
  return descending ? -result : result
}

export function SortableTable<T>({ rows, columns, rowKey, initial = 0, empty }: {
  rows: T[]; columns: Column<T>[]; rowKey: (row: T) => Key; initial?: number; empty?: string
}) {
  const [sort, setSort] = useState({ index: initial, descending: Boolean(columns[initial].descending) })
  const column = columns[sort.index]
  const sorted = [...rows].sort((a, b) => compare(column.value(a), column.value(b), sort.descending))
  if (!rows.length) return <EmptyState>{empty}</EmptyState>
  return <div className="table-scroll" tabIndex={0} role="region" aria-label="정렬 가능한 데이터 표"><table>
    <thead><tr>{columns.map((col, index) => <th key={col.label} scope="col" aria-sort={sort.index === index ? sort.descending ? 'descending' : 'ascending' : undefined}>
      <button onClick={() => setSort({ index, descending: sort.index === index ? !sort.descending : Boolean(col.descending) })}>
        {col.label} <span aria-hidden="true">{sort.index === index ? sort.descending ? '↓' : '↑' : '↕'}</span>
      </button>
    </th>)}</tr></thead>
    <tbody>{sorted.map((row) => <tr key={rowKey(row)}>{columns.map((col) => <td key={col.label}>{col.render ? col.render(row) : col.value(row) ?? '—'}</td>)}</tr>)}</tbody>
  </table></div>
}
