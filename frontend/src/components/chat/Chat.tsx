import { useEffect, useRef, useState } from 'react'
import { Bot, Copy, Plus, Send, Square } from 'lucide-react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { ChatState } from '../../hooks/useChat'

const suggestions = [
  '최근 7일간 가장 바쁜 항만은?',
  '최근 30일간 입항이 가장 많은 항만은?',
  '최근 7일간 출항이 가장 많은 항만은?',
  '최근 90일간 입출항이 가장 활발한 항만은?',
]

function CopyAnswer({ answer }: { answer: string }) {
  const [status, setStatus] = useState('')
  async function copy() {
    try { await navigator.clipboard.writeText(answer); setStatus('복사됨') }
    catch { setStatus('복사 실패') }
  }
  return <button onClick={() => void copy()}><Copy size={14} /> {status || '답변 복사'}</button>
}

export function Chat({ chat }: { chat: ChatState }) {
  const scroll = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const { messages, question, isLoading, error, notice } = chat
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight
  }, [messages, question, isLoading, error, notice])

  return <section className="chat">
    <div className="chat-head"><span><Bot size={20} /> AI Assistant</span><button disabled={isLoading || (!messages.length && !question)} onClick={chat.clearConversation}><Plus size={16} /> 새 대화</button></div>
    <div className="chat-scroll" ref={scroll} role="log" aria-label="대화 기록">
      {!messages.length && !question && <div className="chat-welcome"><Bot size={30} /><p>안녕하세요. Port Pulse AI Assistant입니다. 항만 입출항 현황과 기간별 항만 순위에 대해 질문해 주세요.</p>
        <div className="suggestions">{suggestions.map((question) => <button key={question} onClick={() => { chat.setDraft(question); input.current?.focus() }}>{question}</button>)}</div>
      </div>}
      {messages.map((item) => item.role === 'user'
        ? <div key={item.id} className="bubble user">{item.message}</div>
        : <article key={item.id} className="bubble assistant" aria-label="AI 답변">
          <div className="markdown"><Markdown skipHtml remarkPlugins={[remarkGfm]} components={{
            img: ({ alt }) => <span>{alt}</span>,
            table: ({ children }) => <div className="table-scroll" role="region" aria-label="답변 데이터 표" tabIndex={0}><table>{children}</table></div>,
          }}>{item.message}</Markdown></div>
          <footer className="answer-meta"><span>{item.toolUsed === 'getTopPorts' && <>데이터 조회 완료 · </>}응답 시간 {(item.executionTimeMs / 1000).toFixed(2)}초</span><CopyAnswer answer={item.message} /></footer>
        </article>)}
      {question && <div className="bubble user">{question}</div>}
      {isLoading && <p className="notice">답변을 기다리는 중 · {chat.elapsed}초</p>}
      {notice && <p className="notice">{notice}</p>}
      {error && <div className="notice error" role="alert">{error} <button onClick={() => void chat.retryMessage()}>다시 시도</button></div>}
    </div>
    <form className="composer" onSubmit={(event) => { event.preventDefault(); void chat.sendMessage() }}>
      <div className="composer-input"><textarea ref={input} value={chat.draft} rows={2} readOnly={isLoading} aria-label="메시지" placeholder="항만 입출항 데이터에 대해 질문하세요"
        onChange={(event) => chat.setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return
          event.preventDefault()
          void chat.sendMessage()
        }} />
      {isLoading
        ? <button type="button" onClick={chat.cancelRequest}><Square size={16} /> 취소</button>
        : <button className="primary" disabled={!chat.draft.trim()}><Send size={16} /> 전송</button>}</div>
      <small>Enter 전송 · Shift + Enter 줄바꿈 · 질문은 한 건씩 처리됩니다.</small>
    </form>
  </section>
}
