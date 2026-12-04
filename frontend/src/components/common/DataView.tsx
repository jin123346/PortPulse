import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'

export function EmptyState({ children = '표시할 데이터가 없습니다.' }: { children?: ReactNode }) {
  return <div className="empty">{children}</div>
}

export function DataView<T>({ query, children }: { query: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  if (query.isPending) return <div className="skeleton" role="status">불러오는 중…</div>
  if (query.isError) return <div className="notice error" role="alert">{query.error.message} <button onClick={() => void query.refetch()}>다시 조회</button></div>
  return children(query.data)
}

export function Metric({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return <div className="metric"><span>{label}</span><strong>{value}</strong>{note && <small>{note}</small>}</div>
}

export function Section({ title, extra, children }: { title: string; extra?: ReactNode; children: ReactNode }) {
  return <section className="surface"><div className="section-head"><h2>{title}</h2>{extra}</div>{children}</section>
}
