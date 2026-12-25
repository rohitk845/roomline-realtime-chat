# Authentication and API

## Identity and request flow

1. The browser sends a username and password in a JSON POST body. Use TLS outside localhost. The server lowercases usernames and stores a BCrypt hash with cost 12. The account ID is unique in MongoDB.
2. On registration or successful login, the server returns username, token and expiresAt (Unix milliseconds). The JWT uses HS256, issuer roomline, the normalized username as subject, a random ID and a 30-minute lifetime. The payload is readable and contains no password.
3. React keeps the session in memory. API calls send an Authorization header with the Bearer scheme. Spring Security checks the signature, issuer, subject and time constraints. No browser cookie is used for authentication. A refresh or sign-out drops the session locally. A copied token would remain valid until expiry.
4. The browser opens the native WebSocket at /chat. The HTTP upgrade alone grants no access to messages. The client supplies the bearer header on the STOMP CONNECT frame. WebSocketConfig validates it with the same decoder, removes the credential header and associates the authenticated principal with that session.
5. The inbound interceptor accepts only the supported room routes and checks membership. The controller obtains the sender from the principal. MongoDB assigns the message ID before the server publishes the message. Expired subscriptions stop receiving messages. The UI signs out at expiry.

## REST

All paths below start with /api/v1. POST bodies are JSON. Only registration and login are public.

| Method | Path | Body or query | Success |
| --- | --- | --- | --- |
| POST | /auth/register | username, password | 201 session |
| POST | /auth/login | username, password | 200 session |
| GET | /rooms | — | 200 array of joined room names |
| POST | /rooms | roomId | 201 roomId object |
| POST | /rooms/{roomId} | No body required | 200 roomId object. Joining twice is safe. |
| GET | /rooms/{roomId}/messages | size from 1 to 50, default 30. Optional before is the oldest ID already displayed. | 200 newest-first array |

Usernames allow 3–24 ASCII letters, digits and underscores. Passwords need at least 10 characters and at most 72 UTF-8 bytes. Room names allow 2–32 lowercase ASCII letters, digits, underscores and hyphens, starting with a letter or digit. The UI lowercases the room name.

Invalid inputs return 400. Invalid sign-in or bearer credentials return 401. Nonmember history returns 403. Joining a missing room returns 404. Duplicate username or room returns 409.

## WebSocket

| Frame | Destination | Data |
| --- | --- | --- |
| CONNECT | /chat transport | Authorization header with the same bearer credential |
| SUBSCRIBE | /topic/room/{roomId} | Joined room only |
| SEND | /app/sendMessage/{roomId} | application/json with a content field of 1–2000 nonblank characters |

Example client payload

```json
{"content":"Is everyone ready?"}
```

The broadcast contains id, roomId, sender, content and timeStamp. The server ignores client identity claims. Invalid authentication or unauthorized destinations produce a generic STOMP error. The UI retries broken connections and merges recent history by message ID. There is no automatic retry of a message lost in transit.

## Code map

- [AuthController](../backend/src/main/java/com/substring/chat/controllers/AuthController.java) handles credentials and token issuance.
- [SecurityConfig](../backend/src/main/java/com/substring/chat/config/SecurityConfig.java) configures BCrypt, JWT validation and the HTTP security chain.
- [WebSocketConfig](../backend/src/main/java/com/substring/chat/config/WebSocketConfig.java) checks STOMP commands and expiry.
- [ChatService](../backend/src/main/java/com/substring/chat/services/ChatService.java) handles membership, storage and pagination.
- [Conversation](../frontend/src/Conversation.jsx) handles subscriptions, reconnection and the composer.
