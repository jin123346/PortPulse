import { useQuery } from '@tanstack/react-query'
import { Activity, Anchor, BarChart3, Bot, LayoutDashboard, Menu, Moon, Sun, Waves } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useMatch, useSearchParams } from 'react-router-dom'
import { dailyQuery, portQuery } from './api/dashboard'
import { Chat } from './components/chat/Chat'
import { Dialog } from './components/common/Dialog'
import { Monitoring } from './components/dashboard/Monitoring'
import { useChat } from './hooks/useChat'
import { AiAssistantPage } from './pages/AiAssistantPage'
import { AnalyticsPage } from './pages/AnalyticsPage'
import { DashboardPage } from './pages/DashboardPage'
import { PortDetailPage } from './pages/PortDetailPage'
import { dateTime } from './utils/format'

const links = [
  { to: '/', title: 'Overview', icon: LayoutDashboard },
  { to: '/ports', title: 'Port Detail', icon: Anchor },
  { to: '/analytics', title: 'Analytics', icon: BarChart3 },
  { to: '/assistant', title: 'AI Assistant', icon: Bot },
  { to: '/monitoring', title: 'System Monitoring', icon: Activity },
]
const grafana = import.meta.env.VITE_GRAFANA_URL ?? (import.meta.env.DEV ? 'http://localhost:3000' : '')

function DataTimestamp() {
  const [params] = useSearchParams()
  const isPort = Boolean(useMatch('/ports'))
  const date = params.get('date') ?? ''
  const daily = useQuery(dailyQuery(date))
  const code = params.get('port') || daily.data?.[0]?.portCode || ''
  const resolved = date || daily.data?.[0]?.kpiDate || ''
  const detail = useQuery({ ...portQuery(code, resolved), enabled: Boolean(isPort && code && resolved) })
  const rows = isPort ? detail.data?.kpi ? [detail.data.kpi] : [] : daily.data ?? []
  const refreshed = rows.flatMap((row) => row.refreshedAt ? [row.refreshedAt] : []).sort().at(-1)
  return <div className="data-timestamp">
    <span>데이터 기준일 <strong>{rows[0]?.kpiDate ?? (date || '—')}</strong></span>
    <span>마지막 갱신 <strong>{dateTime(refreshed)}{refreshed ? ' KST' : ''}</strong></span>
  </div>
}

export function App() {
  const [mobileNav, setMobileNav] = useState(false)
  const [panel, setPanel] = useState(false)
  const [theme, setTheme] = useState(() => {
    const stored = localStorage.getItem('port-pulse-theme')
    return stored === 'dark' || stored === 'light' ? stored : window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  })
  const chat = useChat()
  const assistant = useMatch('/assistant')
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('port-pulse-theme', theme)
  }, [theme])

  return <div className="app-shell">
    <a className="skip-link" href="#main">본문으로 이동</a>
    <aside className={`sidebar ${mobileNav ? 'nav-open' : ''}`} id="navigation">
      <Link to="/" className="brand" onClick={() => setMobileNav(false)}><span><Waves size={22} /></span> Port Pulse</Link>
      <nav aria-label="주 메뉴">{links.map(({ to, title, icon: Icon }) => <NavLink key={to} to={to} end={to === '/'} onClick={() => { setMobileNav(false); setPanel(false) }}><Icon size={18} />{title}</NavLink>)}</nav>
      {grafana && <a className="grafana-link" href={grafana} target="_blank" rel="noreferrer"><Activity size={18} /> Grafana</a>}
    </aside>
    <div className="workspace">
      <header className="topbar">
        <button className="mobile-toggle" aria-label="메뉴" aria-expanded={mobileNav} aria-controls="navigation" onClick={() => setMobileNav(!mobileNav)}><Menu size={20} /></button>
        <DataTimestamp />
        <div className="header-actions">
          <button aria-label={theme === 'dark' ? '라이트 테마' : '다크 테마'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}</button>
          {!assistant && <button className="primary" aria-label="AI Assistant" onClick={() => { setMobileNav(false); setPanel(true) }}><Bot size={18} /><span className="assistant-label">AI Assistant</span></button>}
        </div>
      </header>
      <main id="main" className="main">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/ports" element={<PortDetailPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/assistant" element={<AiAssistantPage chat={chat} />} />
          <Route path="/monitoring" element={<><h1>시스템 모니터링</h1><Monitoring /></>} />
          <Route path="*" element={<><h1>페이지를 찾을 수 없습니다</h1><Link to="/">Overview</Link></>} />
        </Routes>
      </main>
    </div>
    {panel && !assistant && <Dialog title="AI Assistant" onClose={() => setPanel(false)}>
      <div className="drawer-toolbar"><Link to="/assistant" onClick={() => setPanel(false)}>전체 화면 열기</Link></div>
      <Chat chat={chat} />
    </Dialog>}
  </div>
}
