# SignalR Real-Time Chat

A real-time chat application built with **ASP.NET Core 8 and SignalR** — chat rooms, live presence tracking, typing indicators and instant message delivery over WebSockets.

Built by [Abhishek Rana (Avi)](https://github.com/avi-dotnet), Senior .NET Full-Stack Developer, demonstrating the real-time patterns I use in production systems.

## Features

- **Chat rooms** — join a named room and chat with everyone in it; messages are scoped per room
- **Presence tracking** — see who is online in your room, updated live as people join and leave
- **Typing indicators** — "X is typing…" notifications, throttled on the client
- **Join/leave announcements** — system messages when someone enters or exits a room
- **Connection lifecycle handling** — graceful cleanup on disconnect so presence never goes stale
- **Clean browser UI** — vanilla JS + the official SignalR client from CDN, no build step

## Architecture

```mermaid
flowchart LR
    Browser[Browser<br/>index.html + chat.js] -->|WebSocket| Hub[ChatHub<br/>SignalR]
    Hub --> Rooms[SignalR Groups<br/>one per room]
    Hub --> Presence[Presence Store<br/>ConcurrentDictionary]
    Rooms --> Browser
```

- `ChatHub` is the single real-time endpoint (`/chathub`).
- Each room maps to a SignalR **group**; `Clients.Group(room)` fans messages out to members only.
- Presence lives in a thread-safe `ConcurrentDictionary` keyed by connection id, so the hub stays stateless per invocation while presence remains accurate under concurrency.
- The browser client uses the official `@microsoft/signalr` JS library with automatic reconnect.

## Getting Started

### Prerequisites

- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)

### Run

```bash
git clone https://github.com/avi-dotnet/signalr-realtime-chat.git
cd signalr-realtime-chat
dotnet run --project src/RealtimeChat
```

Open the printed URL (e.g. `http://localhost:5000`), pick a display name and room, and start chatting. Open a second browser window to see presence and typing indicators live.

## Hub API

| Client → Server | Purpose |
|---|---|
| `JoinRoom(userName, room)` | Join a room and announce presence |
| `SendMessage(room, message)` | Broadcast a message to the room |
| `SendTyping(room)` | Notify the room that the user is typing |

| Server → Client | Purpose |
|---|---|
| `ReceiveMessage(user, message, timestamp)` | A chat message arrived |
| `UserJoined(user)` / `UserLeft(user)` | Presence change in the room |
| `PresenceUpdated(users[])` | Full online-user list for the room |
| `UserTyping(user)` | Typing indicator |

## Tech Stack

C# · ASP.NET Core 8 · SignalR · JavaScript · HTML/CSS

## License

MIT — see [LICENSE](LICENSE).
