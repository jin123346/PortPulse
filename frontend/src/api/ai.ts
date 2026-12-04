import { jsonPost, request } from './client'
import type { ChatResponse } from '../types/api'

export const sendChat = (message: string, conversationId: string | null, signal: AbortSignal) =>
  request<ChatResponse>('/api/ai/chat', jsonPost({ message, conversationId: conversationId ?? undefined }, signal), 90000)
