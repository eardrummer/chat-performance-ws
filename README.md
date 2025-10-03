# Chat Performance WebSocket App (Replit/GitHub Ready)

Local or hosted (Replit) chat setup designed for a performance:
- Audience joins the **client** page (black screen with just an input).
- You project the **server** page (long thin livestream-style chat window).
- Only the server page displays the running chat. Clients only send messages.

**Changes requested:**
- Larger chat font on server page.
- Deterministic per-username colors for client names.
- Distinct color for `author` messages.

## Quick start (local)

```bash
cd chat-performance
npm install
npm start
```

Open:
- Server view (project this): http://localhost:3000/server.html
- Client view (share this):  http://localhost:3000/client.html

## Deploy to Replit
- Import this repo from GitHub.
- Set the Run command to `npm start` if prompted.
- Use `https://.../server.html` for the projector; audience scans the QR to join.

## Notes
- WebSocket endpoint: `/ws` (plain `ws` library).
- History buffer: last **20** messages are shown when (re)opening the server page.
- Client usernames are `ColorAnimal##` (e.g., `CrimsonOtter123`).
