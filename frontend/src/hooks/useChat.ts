import { useEffect, useRef, useState } from 'react'
import { sendChat } from '../api/ai'
import { ApiError } from '../api/client'

export type ChartData =
  | { kind: 'bar' | 'line'; categories: string[]; series: { label: string; values: number[] }[] }
  | { kind: 'table'; columns: string[]; rows: (string | number | null)[][] }

export type ChatMessage =
  | { id: string; role: 'user'; message: string }
  | { id: string; role: 'assistant'; message: string; toolUsed: string | null; executionTimeMs: number; chart?: ChartData }

type Session = { conversationId: string; messages: ChatMessage[]; lastActivityAt: number }
const ttl = 30 * 60 * 1000
const expiredNotice = '이전 대화 세션이 종료되어 새로운 대화가 시작되었습니다.'
const keys = ['portpulse.ai.conversationId', 'portpulse.ai.messages', 'portpulse.ai.lastActivityAt'] as const
const isExpired = (session: Session) => Date.now() - session.lastActivityAt >= ttl

function restoreSession(): { session: Session | null; notice: string } {
  try {
    const [conversationId, savedMessages, savedActivity] = keys.map((key) => sessionStorage.getItem(key))
    const lastActivityAt = Number(savedActivity)
    if (conversationId && savedMessages && lastActivityAt > 0 && Number.isFinite(lastActivityAt)) {
      if (Date.now() - lastActivityAt >= ttl) return { session: null, notice: expiredNotice }
      const messages: ChatMessage[] = JSON.parse(savedMessages)
      if (Array.isArray(messages) && messages.every((item) =>
        item && typeof item.id === 'string' && typeof item.message === 'string' &&
        (item.role === 'user' || (item.role === 'assistant' && Number.isFinite(item.executionTimeMs))))) {
        return { session: { conversationId, messages, lastActivityAt }, notice: '' }
      }
    }
  } catch {
    // Storage may be blocked or contain an invalid snapshot.
  }
  return { session: null, notice: '' }
}

function saveSession(session: Session | null) {
  try {
    if (!session) {
      for (const key of keys) sessionStorage.removeItem(key)
      return
    }
    const values = [session.conversationId, JSON.stringify(session.messages), String(session.lastActivityAt)]
    keys.forEach((key, index) => sessionStorage.setItem(key, values[index]))
  } catch {
    // Keep the active conversation in memory when storage is unavailable.
  }
}

function chatError(error: unknown) {
  if (error instanceof ApiError) {
    switch (error.status) {
      case 400: return `잘못된 요청입니다. ${error.message}`
      case 429: return 'AI 요청 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.'
      case 503: return 'AI 모델을 일시적으로 사용할 수 없습니다. 잠시 후 다시 시도해 주세요.'
      case 500: return '서버 내부 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'
    }
  }
  return error instanceof Error ? error.message : '답변을 불러오지 못했습니다.'
}

export function useChat() {
  const active = useRef<AbortController | null>(null)
  const sequence = useRef(0)
  const [conversation, setConversation] = useState(restoreSession)
  const [draft, setDraft] = useState('')
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [question, setQuestion] = useState('')
  const [error, setError] = useState('')
  const { session, notice } = conversation

  useEffect(() => () => active.current?.abort(), [])
  useEffect(() => { saveSession(session) }, [session])
  useEffect(() => {
    if (!session || startedAt !== null) return
    const expire = () => {
      if (active.current || !isExpired(session)) return
      setConversation({ session: null, notice: expiredNotice })
      setQuestion('')
      setError('')
    }
    const timer = window.setTimeout(expire, Math.max(0, session.lastActivityAt + ttl - Date.now()))
    window.addEventListener('focus', expire)
    return () => { window.clearTimeout(timer); window.removeEventListener('focus', expire) }
  }, [session, startedAt])
  useEffect(() => {
    if (startedAt === null) return
    const timer = window.setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 250)
    return () => window.clearInterval(timer)
  }, [startedAt])

  async function run(prompt: string, clearDraft: boolean) {
    if (active.current || !prompt) return
    const controller = new AbortController()
    active.current = controller
    const expired = session !== null && isExpired(session)
    const previous = expired ? null : session
    if (expired) setConversation({ session: null, notice: expiredNotice })
    if (clearDraft) setDraft('')
    setQuestion(prompt)
    setElapsed(0)
    setStartedAt(Date.now())
    setError('')
    try {
      const { conversationId, message, toolUsed, executionTimeMs } = await sendChat(prompt, previous?.conversationId ?? null, controller.signal)
      if (active.current === controller) {
        if (!conversationId) throw new Error('서버에서 대화 세션 정보를 받지 못했습니다.')
        const replaced = previous !== null && previous.conversationId !== conversationId
        const id = `${Date.now()}-${++sequence.current}`
        const messages: ChatMessage[] = [
          ...(replaced ? [] : previous?.messages ?? []),
          { id: `${id}-user`, role: 'user', message: prompt },
          { id: `${id}-assistant`, role: 'assistant', message, toolUsed, executionTimeMs },
        ]
        setConversation({ session: { conversationId, messages, lastActivityAt: Date.now() }, notice: replaced || expired || !previous && notice === expiredNotice ? expiredNotice : '' })
        setQuestion('')
      }
    } catch (error) {
      if (active.current === controller) {
        setError(chatError(error))
      }
    } finally {
      if (active.current === controller) {
        active.current = null
        setStartedAt(null)
      }
    }
  }

  function abort() {
    const controller = active.current
    active.current = null
    controller?.abort()
    setStartedAt(null)
  }

  return {
    messages: session?.messages ?? [], question, draft, setDraft, elapsed, notice, isLoading: startedAt !== null, error,
    sendMessage: () => run(draft.trim(), true),
    retryMessage: () => error && run(question, false),
    cancelRequest: () => {
      abort()
      setQuestion('')
      setConversation({ session, notice: '브라우저에서 응답 대기를 취소했습니다.' })
    },
    clearConversation: () => {
      if (active.current) return
      setConversation({ session: null, notice: '' })
      setQuestion('')
      setDraft('')
      setError('')
    },
  }
}

export type ChatState = ReturnType<typeof useChat>
