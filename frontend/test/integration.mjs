// Runs against a local, disposable Roomline database. Creates two accounts and a room.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { Client } from '@stomp/stompjs'

const base = 'http://127.0.0.1:' + Number(process.env.PORT || 8080)
const suffix = randomUUID().slice(0, 8)
const name = 'test_' + suffix
const credentials = { username: name, password: randomUUID() }
const roomId = 'lab-' + suffix
const history = 'rooms/' + roomId + '/messages'
const topic = '/topic/room/' + roomId
const destination = '/app/sendMessage/' + roomId

async function api(path, status, token, body) {
  const response = await fetch(base + '/api/v1/' + path, {
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: 'Bearer ' + token }),
    },
    method: body ? 'POST' : 'GET',
    body: JSON.stringify(body),
  })
  assert.equal(response.status, status, path + ' returned ' + response.status)
  if (response.ok) return response.json()
}
const a = await api('auth/register', 201, null, credentials)
assert.ok(a.token && !a.hash && !a.password)
await api('auth/register', 409, null, credentials)
await api('auth/login', 401, null, { ...credentials, password: randomUUID() })
await api('auth/login', 200, null, credentials)
const b = await api('auth/register', 201, null, {
  username: 'second_' + suffix,
  password: randomUUID(),
})
await api('rooms', 401)
await api('rooms', 401, 'invalid')
await api('rooms', 201, a.token, { roomId })
await api('rooms', 409, a.token, { roomId })
await api(history, 403, b.token)
await api(history + '?size=51', 400, a.token)
await api(history + '?before=bad', 400, a.token)
console.log(
  'PASS registration, duplicate checks, login, bearer validation and history authorization',
)

async function socket(token, action, expected) {
  const client = new Client({
    brokerURL: base.replace('http', 'ws') + '/chat',
    connectHeaders: token ? { Authorization: 'Bearer ' + token } : {},
    reconnectDelay: 0,
  })
  try {
    const result = await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(Error('Timed out waiting for ' + expected)),
        6000,
      )
      function done(value) {
        clearTimeout(timer)
        resolve(value)
      }
      client.onConnect = () => action(client, done)
      client.onStompError = () => done('denied')
      client.onWebSocketClose = () => done('closed')
      client.activate()
    })
    assert.equal(result, expected)
  } finally {
    await client.deactivate({ force: true })
  }
}
await socket(null, (_, done) => done('accepted'), 'denied')
await socket(b.token, (c) => c.subscribe(topic, () => {}), 'denied')
const publish = (client, content, path = destination) =>
  client.publish({
    destination: path,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ content, sender: 'not_the_authenticated_sender' }),
  })
await socket(b.token, (c) => publish(c, 'blocked'), 'denied')
await socket(a.token, (c) => publish(c, 'blocked', topic), 'denied')
assert.deepEqual(await api(history, 200, a.token), [])
console.log(
  'PASS unauthenticated CONNECT, nonmember SUBSCRIBE and SEND, direct broker publish rejected',
)
await api('rooms/' + roomId, 200, b.token, {})
await socket(
  a.token,
  (client, done) => {
    let count = 0
    client.subscribe(topic, (frame) => {
      const message = JSON.parse(frame.body)
      if (message.sender !== name) return done('wrong sender')
      if (++count === 3) done('received')
    })
    for (const content of ['first', 'second', 'third']) publish(client, content)
  },
  'received',
)
const page = await api(history + '?size=2', 200, b.token)
assert.equal(page.length, 2)
const previous = await api(
  history + '?size=2&before=' + page[1].id,
  200,
  b.token,
)
assert.equal(previous.length, 1)
assert.deepEqual([...page, ...previous].map((m) => m.content).sort(), [
  'first',
  'second',
  'third',
])
console.log(
  'PASS authenticated sender, delivery, membership and cursor pagination',
)
