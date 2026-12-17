import type { Server as HttpServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { authenticateToken, parseCookies, SESSION_COOKIE } from './auth.js';
import { q } from './db.js';

interface AuthedSocket extends WebSocket {
  userId?: number;
  uname?: string;
  rooms?: Set<string>;
  isAlive?: boolean;
}

const userSockets = new Map<number, Set<AuthedSocket>>();
let wss: WebSocketServer | null = null;

export function isUserOnlineWs(userId: number): boolean {
  const set = userSockets.get(userId);
  return !!set && set.size > 0;
}

export function onlineUserCount(): number {
  return userSockets.size;
}

export function sendToUser(userId: number, event: string, data: unknown) {
  const set = userSockets.get(userId);
  if (!set) return;
  const payload = JSON.stringify({ event, data });
  for (const ws of set) {
    if (ws.readyState === WebSocket.OPEN) ws.send(payload);
  }
}

export function broadcastRoom(room: string, event: string, data: unknown, excludeUserId?: number) {
  if (!wss) return;
  const payload = JSON.stringify({ event, data });
  for (const client of wss.clients) {
    const ws = client as AuthedSocket;
    if (ws.readyState !== WebSocket.OPEN || !ws.userId) continue;
    if (excludeUserId && ws.userId === excludeUserId) continue;
    if (room === '*' || ws.rooms?.has(room)) {
      ws.send(payload);
    }
  }
}

export function broadcastAll(event: string, data: unknown) {
  broadcastRoom('*', event, data);
}

export function setupRealtime(server: HttpServer) {
  wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url || '/', 'http://localhost');
    if (url.pathname !== '/ws') {
      return;
    }

    // Authenticate from Sec-WebSocket-Protocol token, query token, or HttpOnly session cookie
    let token = url.searchParams.get('token') || '';
    if (!token && req.headers.cookie) {
      const fakeReq = { headers: { cookie: req.headers.cookie } } as any;
      token = parseCookies(fakeReq)[SESSION_COOKIE] || '';
    }
    const user = token ? authenticateToken(token) : null;
    if (!user) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    wss!.handleUpgrade(req, socket, head, (ws) => {
      const client = ws as AuthedSocket;
      client.userId = user.id;
      client.uname = user.uname;
      client.rooms = new Set(['lobby']);
      const mem = q('SELECT guild_id FROM guild_members WHERE user=?').get(user.id) as { guild_id: number } | undefined;
      if (mem) client.rooms.add(`guild:${mem.guild_id}`);
      client.isAlive = true;

      let set = userSockets.get(user.id);
      if (!set) {
        set = new Set();
        userSockets.set(user.id, set);
      }
      set.add(client);
      q('UPDATE users SET seen=? WHERE id=?').run(Date.now(), user.id);

      client.send(JSON.stringify({ event: 'ws:ready', data: { userId: String(user.id), online: userSockets.size } }));
      broadcastAll('presence:update', { userId: String(user.id), online: true, count: userSockets.size });

      client.on('pong', () => {
        client.isAlive = true;
      });

      client.on('message', (raw) => {
        try {
          const msg = JSON.parse(String(raw));
          if (msg && msg.type === 'ping') {
            q('UPDATE users SET seen=? WHERE id=?').run(Date.now(), user.id);
            client.send(JSON.stringify({ event: 'pong', data: { t: Date.now() } }));
          } else if (msg && msg.type === 'join' && typeof msg.room === 'string') {
            if (msg.room.startsWith('guild:')) {
              const gid = Number(msg.room.slice(6));
              if (Number.isInteger(gid) && q('SELECT 1 FROM guild_members WHERE guild_id=? AND user=?').get(gid, user.id)) {
                client.rooms?.add(msg.room);
              }
            } else if (msg.room.length <= 40 && msg.room === 'lobby') {
              client.rooms?.add(msg.room);
            }
          } else if (msg && msg.type === 'leave' && typeof msg.room === 'string') {
            if (msg.room !== 'lobby') client.rooms?.delete(msg.room);
          }
        } catch {
          // Ignore malformed client frames
        }
      });

      client.on('close', () => {
        const s = userSockets.get(user.id);
        if (s) {
          s.delete(client);
          if (s.size === 0) {
            userSockets.delete(user.id);
            broadcastAll('presence:update', { userId: String(user.id), online: false, count: userSockets.size });
          }
        }
      });
    });
  });

  const interval = setInterval(() => {
    if (!wss) return;
    for (const client of wss.clients) {
      const ws = client as AuthedSocket;
      if (ws.isAlive === false) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, 30e3);
  interval.unref();

  return wss;
}
