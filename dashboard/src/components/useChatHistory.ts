import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { listMessages, type Message } from '../api/client'

export function useChatHistory(
  name: string,
  active: string | null,
  limit: number,
  setError: (value: string | null) => void,
) {
  const [messages, setMessages] = useState<Message[]>([])
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const pane = useRef<HTMLDivElement>(null)
  const generation = useRef(0)
  const scroll = useRef<number | null>(null)

  useLayoutEffect(() => {
    const el = pane.current
    if (el && scroll.current !== null) {
      el.scrollTop = el.scrollHeight - scroll.current
      scroll.current = null
    }
  })

  const fetchPage = useCallback(
    async (chatId: string, before?: Message) => {
      const token = ++generation.current
      setLoading(true)
      try {
        const { messages: rows } = await listMessages(name, chatId, limit, before)
        if (token !== generation.current) return
        const el = pane.current
        scroll.current = before && el ? el.scrollHeight - el.scrollTop : 0
        setMessages((previous) => {
          const ids = new Set(previous.map((m) => m.id))
          const fresh = rows.filter((m) => !ids.has(m.id)).reverse()
          return before ? [...fresh, ...previous] : [...previous, ...fresh]
        })
        setMore(rows.length === limit && rows.at(-1)?.timestamp != null)
        setError(null)
      } catch (error) {
        if (token === generation.current)
          setError(error instanceof Error ? error.message : 'Erro ao carregar mensagens')
      } finally {
        if (token === generation.current) setLoading(false)
      }
    },
    [name, limit, setError],
  )

  useLayoutEffect(() => {
    setMessages([])
    setMore(false)
    if (active) void fetchPage(active)
    return () => {
      generation.current++
    }
  }, [active, fetchPage])

  return {
    messages,
    setMessages,
    refreshMessages: fetchPage,
    pane,
    loading,
    more,
    older: () => {
      if (active && messages[0] && !loading) void fetchPage(active, messages[0])
    },
  }
}
