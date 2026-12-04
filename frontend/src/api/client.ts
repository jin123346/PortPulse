const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '')

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

export async function request<T>(path: string, options: RequestInit = {}, timeout = 15000): Promise<T> {
  const deadline = AbortSignal.timeout(timeout)
  const signal = options.signal ? AbortSignal.any([options.signal, deadline]) : deadline
  try {
    const response = await fetch(apiBase + path, { ...options, signal })
    if (!response.ok) {
      const error = await response.json().catch(() => null)
      throw new ApiError(typeof error?.message === 'string' ? error.message : `API 요청 실패 (HTTP ${response.status})`, response.status)
    }
    return await response.json() as T
  } catch (error) {
    if (options.signal?.aborted || error instanceof ApiError) throw error
    if (deadline.aborted) throw new Error('응답 시간이 초과되었습니다.')
    if (error instanceof SyntaxError) throw new Error('API 응답 형식이 올바르지 않습니다.')
    throw new Error('서버에 연결할 수 없습니다. 연결 상태를 확인해 주세요.')
  }
}

export function jsonPost(body: unknown, signal?: AbortSignal): RequestInit {
  return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal }
}
