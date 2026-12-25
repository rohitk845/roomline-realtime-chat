import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Client } from '@stomp/stompjs'
import { api } from './api'

function merge(existing, incoming) {
  const index = new Map(existing.map((row) => [row.id, row]))
  incoming.forEach((row) => index.set(row.id, row))
  return [...index.values()].sort((a, b) => a.id.localeCompare(b.id))
}

export default function Conversation({ room, session }) {
  const [messages, setMessages] = useState([])
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('Connecting')
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const connection = useRef(null)
  const log = useRef(null)
  const previous = useRef(null)
  const stick = useRef(true)
  const endpoint = 'rooms/' + room + '/messages'

  useLayoutEffect(() => {
    const box = log.current
    if (previous.current) {
      box.scrollTop += box.scrollHeight - previous.current
      previous.current = null
    } else if (stick.current) box.scrollTop = box.scrollHeight
  }, [messages])

  useEffect(() => {
    let active = true
    const socket = new Client({
      brokerURL:
        (location.protocol === 'https:' ? 'wss://' : 'ws://') +
        location.host +
        '/chat',
      connectHeaders: { Authorization: 'Bearer ' + session.token },
      reconnectDelay: 3500,
      connectionTimeout: 9000,
      onConnect: async () => {
        if (!active) return
        socket.subscribe('/topic/room/' + room, (frame) => {
          if (!active) return
          const row = JSON.parse(frame.body)
          const box = log.current
          stick.current =
            row.sender === session.username ||
            box.scrollHeight - box.clientHeight - box.scrollTop < 80
          setMessages((list) => merge(list, [row]))
        })
        setStatus('Connected')
        setError('')
        try {
          const rows = await api(endpoint, session)
          if (active) {
            setMessages((list) => merge(list, rows))
            setMore(rows.length === 30)
          }
        } catch (e) {
          if (active) setError(e.message)
        }
      },
      onWebSocketClose: () => {
        if (active) setStatus('Reconnecting')
      },
      onStompError: () => {
        if (active) setError('Connection rejected. Try signing in again.')
      },
    })
    connection.current = socket
    socket.activate()
    return () => {
      active = false
      connection.current = null
      void socket.deactivate()
    }
  }, [room, session, retry, endpoint])

  async function older() {
    setLoading(true)
    try {
      const rows = await api(endpoint + '?before=' + messages[0].id, session)
      previous.current = log.current.scrollHeight
      setMessages((list) => merge(list, rows))
      setMore(rows.length === 30)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  function send(e) {
    e.preventDefault()
    if (!draft.trim() || !connection.current?.connected) return
    try {
      connection.current.publish({
        destination: '/app/sendMessage/' + room,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ content: draft.trim() }),
      })
      setDraft('')
    } catch {
      setError('Could not send. Check the connection and try again.')
    }
  }

  return (
    <section className="chat">
      <header className="row">
        <h2>
          <b>#</b> {room}
        </h2>
        <span className={'status ' + status}>{status}</span>
      </header>
      {error && (
        <div role="alert">
          {error} <button onClick={() => setRetry(retry + 1)}>Retry</button>
        </div>
      )}
      <div ref={log} className="messages" role="log" aria-label="Room messages">
        {more && (
          <button className="older" disabled={loading} onClick={older}>
            {loading ? 'Loading…' : '↑ Earlier messages'}
          </button>
        )}
        {!messages.length && status === 'Connected' && !error && (
          <div className="welcome">
            <div className="hash">#</div>
            <h2>Welcome to {room}</h2>
            <p>Send the first message to get things started.</p>
          </div>
        )}
        {messages.map((row) => {
          const mine = row.sender === session.username
          const time = new Date(row.timeStamp)
          return (
            <article key={row.id} className={mine ? 'mine' : ''}>
              <span className="avatar">{row.sender[0]}</span>
              <div>
                <div className="by">
                  <strong>{mine ? 'You' : row.sender}</strong>
                  <time dateTime={row.timeStamp}>
                    {time.toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </time>
                </div>
                <div className="bubble">{row.content}</div>
              </div>
            </article>
          )
        })}
      </div>
      <form className="compose" onSubmit={send}>
        <textarea
          rows="2"
          aria-label="Message"
          placeholder={'Message #' + room}
          value={draft}
          maxLength={2000}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing)
              send(e)
          }}
        />
        <button
          aria-label="Send message"
          disabled={status !== 'Connected' || !draft.trim()}
        >
          ↑
        </button>
      </form>
      <div className="guide">
        Enter to send · Shift + Enter for a new line{' '}
        <span>{draft.length} / 2000</span>
      </div>
    </section>
  )
}
