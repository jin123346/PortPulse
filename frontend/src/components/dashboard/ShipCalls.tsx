import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { eventsQuery, historyQuery } from '../../api/shipcall'
import type { ShipCall } from '../../types/api'
import { dateTime, fmt, minutes, timestamp } from '../../utils/format'
import { stay, stayLabels } from '../../utils/stay'
import { DataView, EmptyState } from '../common/DataView'
import { Dialog } from '../common/Dialog'
import { SortableTable } from '../common/SortableTable'

function StayCell({ ship, now }: { ship: ShipCall; now: number }) {
  const info = stay(ship, now)
  return <div title={ship.departureSource ?? undefined}>
    <span className={`badge ${info.kind === 'gap' ? 'warning' : info.kind === 'done' ? 'good' : ''}`}>{stayLabels[info.kind]}</span>
    {info.duration != null && <> {info.kind === 'gap' && '최대 '}{minutes(info.duration)}</>}
    {info.note && <small className="block">{info.note}</small>}
  </div>
}

function ShipHistory({ ship, onClose }: { ship: ShipCall; onClose: () => void }) {
  const [selected, setSelected] = useState(ship.shipCallId)
  const history = useQuery(historyQuery(ship.clsgn ?? ''))
  const events = useQuery(eventsQuery(selected))
  const now = Date.now()
  const rows = history.data ?? []
  function withNext(call: ShipCall): ShipCall {
    if (call.nextArrivalDt) return call
    const arrival = timestamp(call.arrivalDt)
    const next = rows.filter((row) => timestamp(row.arrivalDt) > arrival).sort((a, b) => timestamp(a.arrivalDt) - timestamp(b.arrivalDt))[0]
    return next ? { ...call, nextArrivalDt: next.arrivalDt, nextPortName: next.portName } : call
  }
  const call = withNext(rows.find((row) => row.shipCallId === selected) ?? ship)
  return <Dialog title={ship.vesselName || '선박 히스토리'} onClose={onClose}>
    <div className="drawer-body">
      <p className="muted">{[ship.clsgn, ship.vesselKindName || ship.vesselKindCd, ship.grossTonnage != null ? `${fmt(ship.grossTonnage)} GT` : null].filter(Boolean).join(' · ')}</p>
      <h2>관제 타임라인</h2>
      <p>{call.portName || call.portCode} · 입항 {dateTime(call.arrivalDt)} · 출항 {dateTime(call.departureDt)}</p>
      <StayCell ship={call} now={now} />
      <DataView query={events}>{(items) => items.length ? <ol className="timeline">
        {items.map((item, index) => <li key={`${item.eventSeq}-${index}`}>
          <strong>{item.eventName || item.eventCode || '이벤트'}</strong><span> · {dateTime(item.eventDt)}</span>
          {item.facilityName && <div>{item.facilityName}</div>}
          {item.minutesToNext != null ? <small className={item.minutesToNext >= 360 ? 'warning-text' : ''}>다음 이벤트까지 {minutes(item.minutesToNext)}</small>
            : index === items.length - 1 ? <small>{item.eventName?.includes('출항') ? '관제 종료' : '진행 중'}</small> : null}
        </li>)}
      </ol> : <EmptyState>관제 기록이 없습니다.</EmptyState>}</DataView>
      <h2>과거 입출항 이력</h2>
      {ship.clsgn ? <DataView query={history}>{(items) => items.length ? <div className="table-scroll"><table>
        <thead><tr><th>항만</th><th>입항</th><th>출항</th><th>체류</th></tr></thead>
        <tbody>{items.map((item) => <tr key={item.shipCallId}>
          <td><button aria-pressed={item.shipCallId === selected} onClick={() => setSelected(item.shipCallId)}>{item.portName || item.portCode}</button></td>
          <td>{dateTime(item.arrivalDt)}</td><td>{dateTime(item.departureDt)}</td><td><StayCell ship={withNext(item)} now={now} /></td>
        </tr>)}</tbody></table></div> : <EmptyState>이력이 없습니다.</EmptyState>}</DataView> : <EmptyState>호출부호가 없습니다.</EmptyState>}
    </div>
  </Dialog>
}

export function ShipCalls({ arrivals, departures }: { arrivals: ShipCall[]; departures: ShipCall[] }) {
  const [direction, setDirection] = useState<'arrivalDt' | 'departureDt'>('arrivalDt')
  const [filter, setFilter] = useState('')
  const [selected, setSelected] = useState<ShipCall | null>(null)
  const now = Date.now()
  const ships = direction === 'arrivalDt' ? arrivals : departures
  const visible = ships.filter((ship) => !filter || stay(ship, now).kind === filter)
  return <>
    <div className="filters table-filters">
      <button aria-pressed={direction === 'arrivalDt'} onClick={() => { setDirection('arrivalDt'); setFilter('') }}>입항 선박 {fmt(arrivals.length)}</button>
      <button aria-pressed={direction === 'departureDt'} onClick={() => { setDirection('departureDt'); setFilter('') }}>출항 선박 {fmt(departures.length)}</button>
      <label>체류 상태<select value={filter} onChange={(event) => setFilter(event.target.value)}>
        <option value="">전체</option>
        {Object.entries(stayLabels).map(([kind, label]) => <option key={kind} value={kind}>{label} {ships.filter((ship) => stay(ship, now).kind === kind).length}척</option>)}
      </select></label>
    </div>
    <SortableTable rows={visible} rowKey={(ship) => ship.shipCallId} empty={filter ? '해당 상태의 선박이 없습니다.' : '신고 선박이 없습니다.'} columns={[
      { label: direction === 'arrivalDt' ? '입항 시각' : '출항 시각', value: (ship) => timestamp(ship[direction]), render: (ship) => dateTime(ship[direction]) },
      { label: '선박명', value: (ship) => ship.vesselName, render: (ship) => <button className="text-button" onClick={() => setSelected(ship)}>{ship.vesselName || ship.clsgn || '선박 상세'}</button> },
      { label: '호출부호', value: (ship) => ship.clsgn },
      { label: '선종', value: (ship) => ship.vesselKindName || ship.vesselKindCd },
      { label: '총톤수', value: (ship) => ship.grossTonnage, render: (ship) => fmt(ship.grossTonnage), descending: true },
      { label: '체류', value: (ship) => stay(ship, now).duration, render: (ship) => <StayCell ship={ship} now={now} />, descending: true },
      { label: '최종 시설', value: (ship) => ship.lastFacilityName },
      { label: '관제 매칭', value: (ship) => ship.controlMatchPriority, render: (ship) => ship.controlMatchPriority ? `등급 ${ship.controlMatchPriority}` : '미매칭' },
    ]} />
    {selected && <ShipHistory ship={selected} onClose={() => setSelected(null)} />}
  </>
}
