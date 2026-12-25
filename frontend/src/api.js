export async function api(path, session, body) {
  const response = await fetch('/api/v1/' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      ...(session && { Authorization: 'Bearer ' + session.token }),
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
    },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    const reason = {
      400: 'Check the name and length requirements.',
      401: session
        ? 'Session expired. Sign in again.'
        : 'Incorrect username or password.',
      403: 'Join this room before reading messages.',
      404: 'Room not found. Check the name or create it.',
      409: session
        ? 'That room already exists. Try joining it.'
        : 'Username already taken.',
    }[response.status]
    throw new Error(reason || 'Service unavailable. Please try again.')
  }
  return response.json()
}
