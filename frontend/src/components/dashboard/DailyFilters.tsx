import { useState } from 'react'

export function DateSelector({ date, resolved, change }: { date: string; resolved?: string; change: (date: string) => void }) {
  const [draft, setDraft] = useState(date || resolved || '')
  return <form className="filters" onSubmit={(event) => { event.preventDefault(); change(draft) }}>
    <label>기준일<input type="date" value={draft} onChange={(event) => setDraft(event.target.value)} /></label>
    <button className="primary">조회</button><button type="button" onClick={() => { setDraft(resolved || ''); change('') }}>최신</button>
  </form>
}
