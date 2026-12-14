import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import { WebSocketServer, type WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface RoomMember {
  ws: WebSocket;
  role: 'host' | 'guest';
  characterClass: 'knight' | 'archer' | 'mage';
}

function parseCharacterClass(raw: unknown): 'knight' | 'archer' | 'mage' {
  if (raw === 'archer' || raw === 'mage') return raw;
  return 'knight';
}

interface CoopRoom {
  code: string;
  host: RoomMember;
  guest: RoomMember | null;
  createdAt: number;
}

const rooms = new Map<string, CoopRoom>();
const socketMeta = new Map<WebSocket, { roomCode: string; role: 'host' | 'guest' }>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `H${Math.floor(100 + Math.random() * 899)}`;
}

function safeSend(ws: WebSocket | null | undefined, payload: unknown): void {
  if (!ws || ws.readyState !== 1) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // ignore broken pipe
  }
}

function cleanupSocket(ws: WebSocket): void {
  const meta = socketMeta.get(ws);
  if (!meta) return;
  socketMeta.delete(ws);

  const room = rooms.get(meta.roomCode);
  if (!room) return;

  if (meta.role === 'host') {
    if (room.guest) {
      safeSend(room.guest.ws, { type: 'peer:left', reason: 'host_disconnected' });
      socketMeta.delete(room.guest.ws);
    }
    rooms.delete(meta.roomCode);
  } else if (room.guest && room.guest.ws === ws) {
    room.guest = null;
    safeSend(room.host.ws, { type: 'peer:left', reason: 'guest_disconnected' });
  }
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);

  // Authoritative WebSocket Co-op Room Relay on /ws (same port 3000)
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'room:create') {
        cleanupSocket(ws);
        const code = generateRoomCode();
        const characterClass = parseCharacterClass(msg.characterClass);
        const room: CoopRoom = {
          code,
          host: { ws, role: 'host', characterClass },
          guest: null,
          createdAt: Date.now(),
        };
        rooms.set(code, room);
        socketMeta.set(ws, { roomCode: code, role: 'host' });
        safeSend(ws, { type: 'room:created', code, role: 'host', characterClass });
        return;
      }

      if (type === 'room:join') {
        cleanupSocket(ws);
        const code = String(msg.code || '').trim().toUpperCase();
        const characterClass = parseCharacterClass(msg.characterClass);
        const room = rooms.get(code);
        if (!room) {
          safeSend(ws, { type: 'room:error', message: `Salle "${code}" introuvable.` });
          return;
        }
        if (room.guest) {
          safeSend(ws, { type: 'room:error', message: 'Cette salle est déjà complète (2/2).' });
          return;
        }
        room.guest = { ws, role: 'guest', characterClass };
        socketMeta.set(ws, { roomCode: code, role: 'guest' });

        safeSend(ws, {
          type: 'room:joined',
          code,
          role: 'guest',
          hostClass: room.host.characterClass,
          guestClass: characterClass,
        });
        safeSend(room.host.ws, {
          type: 'peer:joined',
          code,
          guestClass: characterClass,
        });
        return;
      }

      const meta = socketMeta.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const peer = meta.role === 'host' ? room.guest : room.host;

      if (type === 'player:sync' || type === 'world:event' || type === 'class:update') {
        if (type === 'class:update') {
          const nextClass = parseCharacterClass(msg.characterClass);
          if (meta.role === 'host') room.host.characterClass = nextClass;
          else if (room.guest) room.guest.characterClass = nextClass;
        }
        if (peer) {
          safeSend(peer.ws, { ...msg, from: meta.role });
        }
      }
    });

    ws.on('close', () => cleanupSocket(ws));
    ws.on('error', () => cleanupSocket(ws));
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  server.listen(port, '0.0.0.0', () => {
    console.log(`Hallownest server + WebSocket Co-op listening on http://0.0.0.0:${port}`);
  });
}

startServer();
