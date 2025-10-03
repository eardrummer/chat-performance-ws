/* chat-performance websocket server */
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const QRCode = require('qrcode');

const PORT = process.env.PORT || 3000;

const app = express();
app.use(express.static('public'));

// Simple local QR endpoint
app.get('/qr', async (req, res) => {
  try {
    const url = req.query.url;
    if (!url) {
      res.status(400).send('Missing url');
      return;
    }
    const png = await QRCode.toBuffer(url, { width: 256, margin: 1 });
    res.set('Content-Type', 'image/png');
    res.send(png);
  } catch (e) {
    console.error('QR error', e);
    res.status(500).send('QR generation failed');
  }
});

const server = http.createServer(app);
const wss = new WebSocket.Server({ server, path: '/ws' });

// In-memory state
const sockets = new Set(); // of { ws, role, username, lastMsgAt }
let userCount = 0; // number of connected clients (role === 'client')
const HISTORY_LIMIT = 20;
const messages = []; // each { username, text }

// Username generator (ColorAnimal##)
const COLORS = [
  "Crimson", "Azure", "Emerald", "Amber", "Violet", "Teal", "Coral", "Indigo",
  "Cobalt", "Saffron", "Cerulean", "Magenta", "Olive", "Fuchsia", "Cyan", "Maroon"
];
const ANIMALS = [
  "Otter", "Falcon", "Panda", "Fox", "Lynx", "Wolf", "Koala", "Tiger",
  "Dolphin", "Eagle", "Badger", "Hawk", "Raven", "Leopard", "Bison", "Heron"
];
function randomInt(n) { return Math.floor(Math.random() * n); }
function makeUsername() {
  const color = COLORS[randomInt(COLORS.length)];
  const animal = ANIMALS[randomInt(ANIMALS.length)];
  const num = String(100 + randomInt(900)); // 100-999
  return `${color}${animal}${num}`;
}

// Helpers
function sanitize(text) {
  // very basic HTML escaping
  return String(text).replace(/&/g, '&amp;')
                     .replace(/</g, '&lt;')
                     .replace(/>/g, '&gt;');
}
function broadcastToServers(msgObj) {
  const data = JSON.stringify(msgObj);
  for (const s of sockets) {
    if (s.role === 'server' && s.ws.readyState === WebSocket.OPEN) {
      s.ws.send(data);
    }
  }
}
function broadcastUserCount() {
  broadcastToServers({ type: 'user_count', data: { count: userCount } });
}
function pushMessage(username, text) {
  const safe = sanitize(text).slice(0, 500); // limit length
  const entry = { username, text: safe };
  messages.push(entry);
  if (messages.length > HISTORY_LIMIT) messages.shift();
  broadcastToServers({ type: 'message', data: entry });
}

wss.on('connection', (ws) => {
  const socketInfo = { ws, role: null, username: null, lastMsgAt: 0 };
  sockets.add(socketInfo);

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch (e) {
      return;
    }
    const { type, data } = msg || {};

    if (type === 'hello') {
      const role = (data && data.role) || 'client';
      socketInfo.role = role;

      if (role === 'client') {
        socketInfo.username = makeUsername();
        userCount += 1;
        ws.send(JSON.stringify({ type: 'welcome', data: { username: socketInfo.username } }));
        broadcastUserCount();
      } else if (role === 'server') {
        ws.send(JSON.stringify({ type: 'user_count', data: { count: userCount } }));
        ws.send(JSON.stringify({ type: 'history', data: { messages } }));
      }
      return;
    }

    // Rate-limit messages per socket (>= 250ms apart)
    const now = Date.now();
    if (now - socketInfo.lastMsgAt < 250) return;
    socketInfo.lastMsgAt = now;

    if (type === 'chat' && socketInfo.role === 'client') {
      if (!data || !data.text || !String(data.text).trim()) return;
      pushMessage(socketInfo.username, data.text);
      return;
    }

    if (type === 'author_chat' && socketInfo.role === 'server') {
      if (!data || !data.text || !String(data.text).trim()) return;
      pushMessage('author', data.text);
      return;
    }
  });

  ws.on('close', () => {
    if (socketInfo.role === 'client') {
      userCount = Math.max(0, userCount - 1);
      broadcastUserCount();
    }
    sockets.delete(socketInfo);
  });
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`Client page:  http://localhost:${PORT}/client.html`);
  console.log(`Server page:  http://localhost:${PORT}/server.html`);
});
