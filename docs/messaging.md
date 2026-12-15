# Messaging

Real-time messaging uses Socket.IO namespace `/messaging`. REST endpoints under `/conversations` and `/meetings` provide history, inbox and meeting lookups.

## Authentication

Pass the access token in the Socket.IO handshake:

```ts
import { io, Socket } from 'socket.io-client';

const socket: Socket = io('http://localhost:3000/messaging', {
  auth: { token: accessToken },
  withCredentials: true,
  transports: ['websocket'],
});
```

- Install client dependency with `npm install socket.io-client`.
- Tokens are verified once during connection, matching `Authorization: Bearer <token>` on REST.
- Users with a blocked account status (`suspended`, `restricted`, `under_review`, `deactivated_by_user`, `closed`) are disconnected.
- The socket is disconnected automatically when the access token's `exp` is reached.
- Invalid, missing or expired tokens disconnect the socket.

### CORS

The WebSocket gateway uses the same origin allowlist as the HTTP server. Wildcard `*` is not used.

- `http://localhost:3000`
- `http://localhost:3001`
- `http://localhost:3002`
- `https://symbraz-frontend.vercel.app`
- `https://symbraz-api.onrender.com`

Requests without an `Origin` header (for example server-to-server clients) are allowed.

## Rooms and automatic delivery

On successful connection the gateway joins the socket to:

- `user:<userId>` — the authenticated user's personal room.
- One room per conversation the user participates in — the room name is the conversation ID.

Because a connected client is already in each of its conversation rooms, it receives `newMessage` without emitting `joinConversation`. Use `joinConversation` after a new conversation is created while the client is already connected.

## Acknowledgements

`joinConversation`, `sendMessage`, `typing` and `markRead` accept a Socket.IO acknowledgement callback.

Success:

```json
{
  "ok": true,
  "message": {}
}
```

Failure:

```json
{
  "ok": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "You are not a participant in this conversation"
  }
}
```

For `sendMessage`, the success `message` field is the created message object. For the other commands it is a short confirmation string.

Commands that fail validation, permission checks or rate limits return a negative acknowledgement. Unexpected gateway failures emit a typed `error` event with the same `{ code, message }` payload shape instead of Nest's generic `exception` event.

### Error codes

| Code | Meaning |
|---|---|
| `UNAUTHORIZED` | Socket is not authenticated |
| `FORBIDDEN` | Caller is not a participant in the conversation |
| `BAD_REQUEST` | Missing/invalid payload, including empty or too-long message content |
| `NOT_FOUND` | Referenced conversation/meeting does not exist |
| `CONFLICT` | Requested operation conflicts with current server state |
| `RATE_LIMITED` | Caller exceeded the `sendMessage` rate limit |
| `INTERNAL_ERROR` | Unexpected server failure |

## Client-to-server events

### `joinConversation`

Payload:

```json
{ "conversationId": "11111111-1111-4111-8111-111111111111" }
```

Joins the conversation room when the caller is a participant. Success ack: `{ "ok": true, "message": "Joined conversation" }`. Non-participants receive `FORBIDDEN`.

### `sendMessage`

Payload:

```json
{
  "conversationId": "11111111-1111-4111-8111-111111111111",
  "content": "Hello!"
}
```

- Content is trimmed. Empty/whitespace-only content is rejected.
- Maximum length is 5000 characters after trimming.
- Sends are rate limited to 30 messages per 60 seconds per authenticated user. The limiter is in-memory and per server process.
- On success the created message is emitted as `newMessage` to the conversation room.
- Success ack: `{ "ok": true, "message": <created message> }`.

### `typing`

Payload:

```json
{
  "conversationId": "11111111-1111-4111-8111-111111111111",
  "isTyping": true
}
```

Broadcasts typing state to other sockets in the conversation room. Typing is ephemeral and is not persisted.

### `markRead`

Payload:

```json
{ "conversationId": "11111111-1111-4111-8111-111111111111" }
```

Updates the caller's `lastReadAt` to the current server time and emits `conversationRead` to the conversation room. Only participants may mark a conversation read.

## Server-to-client events

### `newMessage`

Emitted to all sockets in the conversation room after a message is sent through either the WebSocket gateway or REST fallback.

```json
{
  "id": "33333333-3333-4333-8333-333333333333",
  "conversationId": "11111111-1111-4111-8111-111111111111",
  "senderId": "44444444-4444-4444-8444-444444444444",
  "type": "text",
  "content": "Hello!",
  "editedAt": null,
  "deletedAt": null,
  "createdAt": "2026-12-15T12:00:00.000Z",
  "updatedAt": "2026-12-15T12:00:00.000Z"
}
```

### `typing`

Emitted to other sockets in the conversation room.

```json
{
  "conversationId": "11111111-1111-4111-8111-111111111111",
  "userId": "44444444-4444-4444-8444-444444444444",
  "isTyping": true
}
```

### `conversationRead`

Emitted to the conversation room after `markRead` succeeds.

```json
{
  "conversationId": "11111111-1111-4111-8111-111111111111",
  "userId": "44444444-4444-4444-8444-444444444444",
  "lastReadAt": "2026-12-15T12:01:00.000Z"
}
```

### `error`

Emitted for unhandled gateway failures.

```json
{
  "code": "INTERNAL_ERROR",
  "message": "Internal server error"
}
```

## REST endpoints

All REST endpoints require `Authorization: Bearer <accessToken>` and return the standard API response envelope.

### Inbox

`GET /conversations/me?page=1&limit=20`

Returns a paginated list of conversations the caller participates in. Each item includes:

- `participants`: `{ id, displayName, photoUrl }[]`
- `lastMessage`: latest non-deleted message, or `null`
- `unreadCount`: count of messages from other senders newer than the caller's `lastReadAt`
- `lastReadAt`, `relatedEntityType`, `relatedEntityId`, `createdAt`, `updatedAt`

Pagination metadata is returned in `meta` as `count`, `total`, `page`, `limit`, `pages`, `timestamp`.

### Message history

`GET /conversations/:id/messages?before=<messageId>&limit=50`

Returns messages newest-first. `limit` defaults to 50 and is capped at 100.

Response `meta` contains `nextCursor` and `hasMore`. To load older pages, repeat the request with `before=<nextCursor>` until `hasMore` is `false`. An unknown or cross-conversation cursor returns `400`.

### Send message fallback

`POST /messages`

```json
{
  "conversationId": "11111111-1111-4111-8111-111111111111",
  "content": "Hello!"
}
```

Same trimming, empty-content and maximum-length rules as the WebSocket event. Real-time clients still receive `newMessage` through the gateway room when connected.

### Mark read

`PATCH /conversations/:id/read`

Returns `{ "read": true, "lastReadAt": "<ISO timestamp>" }`.

### Meeting lookup

`GET /meetings/by-entity?type=booking&id=<bookingId>`

`type` is `booking` or `contract`. Only participants in the meeting's conversation may read it; non-participants receive `403`.

Existing meeting state endpoints remain `PATCH /meetings/:id/start` and `PATCH /meetings/:id/end` (participants only).

## Reconnection guidance

- Keep the access token fresh. Before reconnecting after a token expiry disconnect, refresh it via `POST /auth/refresh`, then update credentials:
  ```ts
  socket.auth = { token: newAccessToken };
  socket.connect();
  ```
- If the initial connection fails because of `connect_error`, fetch a fresh token first; repeated reconnects with the same expired token will keep failing.
- After reconnecting, the gateway automatically rejoins the user and all current conversation rooms. Re-fetch history with `GET /conversations/:id/messages` to fill any messages missed while offline, deduplicating by message `id`.
- Use ack callbacks with a client-side timeout. If the socket disconnects before an ack arrives, resend only after reconnecting and re-checking history to avoid duplicates.
- `typing` state is ephemeral; send `isTyping: false` when input stops and ignore stale typing events after reconnect.
