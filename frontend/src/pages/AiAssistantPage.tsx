import { Chat } from '../components/chat/Chat'
import type { ChatState } from '../hooks/useChat'

export function AiAssistantPage({ chat }: { chat: ChatState }) {
  return <><h1>AI Assistant</h1><Chat chat={chat} /></>
}
