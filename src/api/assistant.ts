import { useQuery } from '@tanstack/react-query'

import { get, post } from '@/api/client'

export interface AssistantStatus {
  enabled: boolean
  suggestions: string[]
}

export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface ChatResponse {
  reply: string
  tools_used: string[]
}

export function useAssistantStatus() {
  return useQuery({
    queryKey: ['assistant', 'status'],
    queryFn: () => get<AssistantStatus>('/assistant/status/'),
    staleTime: 60_000,
    retry: false,
    // While the model server is down, keep checking so the button appears as soon as it is up.
    refetchInterval: (query) => (query.state.data?.enabled ? 5 * 60_000 : 30_000),
  })
}

/** One turn: the client owns the conversation and sends the prior turns each time. */
export function sendChat(message: string, history: ChatTurn[]) {
  return post<ChatResponse>('/assistant/chat/', { message, history: history.slice(-30) }, { timeout: 120_000 })
}
