import { useEffect, useRef, useState } from 'react'
import { api } from './api'
import Conversation from './Conversation'

function Brand() {
  return (
    <div className="brand">
      <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
        <path
          fill="#82e3cb"
          d="M2 8Q2 3 7 3H22Q27 3 27 8V17Q27 22 22 22H12L3 28Z"
        />
        <path
          fill="#ffb484"
          stroke="#123137"
          strokeWidth="2"
          d="M12 17Q12 12 17 12H29Q34 12 34 17V33L27 28H17Q12 28 12 23Z"
        />
      </svg>
      Roomline
    </div>
  )
}

function Access({ onSuccess, notice }) {
  const [signup, setSignup] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    if (new TextEncoder().encode(data.password).length > 72) {
      setError('Passwords must fit in 72 UTF-8 bytes.')
      return
    }
    setBusy(true)
    try {
      onSuccess(await api(signup ? 'auth/register' : 'auth/login', null, data))
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="access">
      <section className="intro">
        <Brand />
        <div className="headline">
          <small>ROOM-BASED CHAT</small>
          <h1>
            One room.
            <br />
            <em>Many voices.</em>
          </h1>
          <p>
            Start a conversation, share the room name and pick up where you left
            off.
          </p>
        </div>
        <svg
          className="waves"
          viewBox="0 0 680 310"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {Array.from({ length: 32 }, (_, i) => (
            <path
              key={i}
              d={`M-20 ${40 + i * 6} C200 ${-75 + i * 12} 260 ${400 - i * 9} 460 ${174 - i * 3} S640 ${40 + i * 7} 720 ${112 + i * 6}`}
              fill="none"
              stroke={i < 24 ? '#82e3cb' : '#ffb484'}
              strokeWidth="1.3"
            />
          ))}
        </svg>
      </section>
      <section className="panel">
        <form className="auth" onSubmit={submit}>
          <small>YOUR ACCOUNT</small>
          <h2>{signup ? 'Create an account' : 'Welcome back'}</h2>
          <p>
            {signup
              ? 'Choose the name others will see in your rooms.'
              : 'Sign in to see your rooms and messages.'}
          </p>
          <label>
            Username
            <input
              name="username"
              placeholder="your_name"
              autoComplete="username"
              required
              pattern="[A-Za-z0-9_]{3,24}"
              title="3–24 letters, digits or underscores"
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              placeholder="At least 10 characters"
              autoComplete={signup ? 'new-password' : 'current-password'}
              minLength={10}
              maxLength={72}
              required
            />
          </label>
          {signup && (
            <p className="hint">
              Use 3–24 letters, numbers or underscores for your username.
              Passwords need 10 characters or more. Use a unique demo password.
                Anyone who joins a room can read its history. Avoid personal details.
            </p>
          )}
          {(error || notice) && <p role="alert">{error || notice}</p>}
          <button className="primary" disabled={busy}>
            {busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}{' '}
            <span>→</span>
          </button>
          <div className="switch">
            {signup ? 'Already registered?' : 'New to Roomline?'}{' '}
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setSignup(!signup)
                setError('')
              }}
            >
              {signup ? 'Sign in' : 'Create account'}
            </button>
          </div>
        </form>
      </section>
    </main>
  )
}

function RoomDialog({ session, done, close }) {
  const ref = useRef(null)
  const [create, setCreate] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  async function submit(e) {
    e.preventDefault()
    const roomId = e.currentTarget.elements.room.value.trim().toLowerCase()
    setBusy(true)
    try {
      const room = await api(create ? 'rooms' : 'rooms/' + roomId, session, {
        roomId,
      })
      done(room.roomId)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <dialog ref={ref} onCancel={close} aria-label="Add room">
      <div className="row">
        <h2>Add a room</h2>
        <button onClick={close} aria-label="Close">
          ✕
        </button>
      </div>
      <div className="tabs">
        {['Create', 'Join'].map((x, i) => (
          <button
            key={x}
            aria-pressed={create === (i === 0)}
            onClick={() => {
              setCreate(i === 0)
              setError('')
            }}
          >
            {x}
          </button>
        ))}
      </div>
      <form onSubmit={submit}>
        <label>
          Room name
          <input
            name="room"
            required
            pattern="[a-zA-Z0-9][a-zA-Z0-9_\x2D]{1,31}"
            placeholder="design-team"
            title="2–32 letters, digits, underscores or hyphens. Start with a letter or digit."
          />
        </label>
        <p className="hint">
          Anyone with an account and the room name can join and read earlier
          messages.
        </p>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {create ? 'Create room' : 'Join room'} <span>→</span>
        </button>
      </form>
    </dialog>
  )
}

function Workspace({ session, logout }) {
  const [rooms, setRooms] = useState([])
  const [current, setCurrent] = useState('')
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let active = true
    api('rooms', session)
      .then((list) => {
        if (active) {
          setRooms(list)
          setCurrent(list[0] || '')
        }
      })
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [session])
  function select(id) {
    setRooms((list) => [...new Set([...list, id])].sort())
    setCurrent(id)
    setAdding(false)
  }
  return (
    <main className="workspace">
      <aside>
        <Brand />
        <div className="row">
          <small>MY ROOMS</small>
          <button
            className="plus"
            aria-label="Add room"
            onClick={() => setAdding(true)}
            disabled={loading}
          >
            +
          </button>
        </div>
        <nav>
          {rooms.map((id) => (
            <button
              aria-current={id === current}
              key={id}
              onClick={() => setCurrent(id)}
            >
              <b>#</b> {id}
            </button>
          ))}
        </nav>
        <footer>
          <span className="avatar">{session.username[0]}</span>
          <strong>{session.username}</strong>
          <button onClick={() => logout('')}>Sign out</button>
        </footer>
      </aside>
      {current ? (
        <Conversation key={current} session={session} room={current} />
      ) : (
        <section className="empty">
          <div>
            <div className="hash">#</div>
            <h2>
              {loading
                ? 'Finding your rooms…'
                : error || 'Start a conversation'}
            </h2>
            {!loading && (
              <>
                <p>Create a room or join one by name.</p>
                <button className="primary" onClick={() => setAdding(true)}>
                  Add a room <span>+</span>
                </button>
              </>
            )}
          </div>
        </section>
      )}
      {adding && (
        <RoomDialog
          session={session}
          done={select}
          close={() => setAdding(false)}
        />
      )}
    </main>
  )
}

export default function App() {
  const [session, setSession] = useState(null)
  const [notice, setNotice] = useState('')
  function logout(message) {
    setSession(null)
    setNotice(message)
  }
  useEffect(() => {
    if (!session) return
    const timer = setTimeout(
      () => logout('Session expired. Please sign in again.'),
      Math.max(0, session.expiresAt - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [session])
  return session ? (
    <Workspace session={session} logout={logout} />
  ) : (
    <Access onSuccess={setSession} notice={notice} />
  )
}
