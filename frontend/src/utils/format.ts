const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 })
export const fmt = (value?: number | null) => value == null ? '—' : number.format(value)
export const pct = (value?: number | null) => value == null ? '—' : `${value > 0 ? '+' : ''}${fmt(value)}%`
export const dateTime = (value?: string | null) => value ? value.replace('T', ' ').slice(0, 16) : '—'
export const kstDate = (value = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(value)
export const kstHour = () => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', hourCycle: 'h23' }).format())
export const offsetDate = (date: string, days: number) => new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10)
export const minutes = (value: number) => `${value >= 60 ? `${Math.floor(value / 60)}시간 ` : ''}${value % 60}분`
export const timestamp = (value: string | null) => value ? Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/.test(value) ? value : `${value}+09:00`) : NaN
