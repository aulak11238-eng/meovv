import http from 'node:http';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import express from 'express';
import { z } from 'zod';
import { db, q } from './src/server/db.js';
import {
  authenticateToken,
  clearSessionCookie,
  extractToken,
  getClientIp,
  hasRecoveryPin,
  HttpError,
  limit,
  loginUser,
  recoverAccount,
  registerUser,
  requireAuth,
  setRecoveryPin,
  setSessionCookie,
  sha,
  verifySameOrigin,
  type AuthedUser,
} from './src/server/auth.js';
import { seasonAt } from './src/server/config/gameCatalog.js';
import { onlineUserCount, setupRealtime } from './src/server/realtime.js';
import { socialRouter } from './src/server/routes/social.js';
import { farmRouter } from './src/server/routes/farm.js';
import { marketRouter } from './src/server/routes/market.js';
import { coopRouter } from './src/server/routes/coop.js';
import { contestRouter } from './src/server/routes/contest.js';
import { guildsRouter } from './src/server/routes/guilds.js';
import { eventsRouter } from './src/server/routes/eventsAndActions.js';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production' && existsSync(resolve(process.cwd(), 'dist/index.html'));

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Security headers (allowing AI Studio iframe preview)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

// Rate limit API calls per IP
app.use('/api', (req, _res, next) => {
  try {
    limit('ip:' + getClientIp(req), 800, 60e3);
    next();
  } catch (err) {
    next(err);
  }
});

/* ---------- Auth Endpoints ---------- */
const authBodySchema = z.object({
  user: z.string().min(1).max(40),
  pass: z.string().min(1).max(100),
  name: z.string().max(40).optional(),
});

app.post('/api/auth/register', (req, res, next) => {
  try {
    const parsed = authBodySchema.parse(req.body || {});
    const result = registerUser(getClientIp(req), parsed);
    setSessionCookie(req, res, result.token);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

app.post('/api/auth/login', (req, res, next) => {
  try {
    const parsed = authBodySchema.parse(req.body || {});
    const result = loginUser(getClientIp(req), parsed);
    setSessionCookie(req, res, result.token);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

app.get('/api/auth/session', (req, res) => {
  const token = extractToken(req);
  if (!token) return res.json({ authenticated: false });
  const user = authenticateToken(token);
  if (!user) return res.json({ authenticated: false });
  res.json({
    authenticated: true,
    id: String(user.id),
    user: user.uname,
    token: user.token,
    hasRecoveryPin: hasRecoveryPin(user.id),
  });
});

const pinSchema = z.object({ pin: z.string().min(4).max(24) });
app.post('/api/auth/recovery-pin', requireAuth as any, (req, res, next) => {
  try {
    const me = (req as express.Request & { user?: AuthedUser }).user!.id;
    const { pin } = pinSchema.parse(req.body || {});
    setRecoveryPin(me, pin);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

const recoverSchema = z.object({
  user: z.string().min(1).max(40),
  pin: z.string().min(4).max(24),
  newPass: z.string().min(6).max(72),
});
app.post('/api/auth/recover', (req, res, next) => {
  try {
    const body = recoverSchema.parse(req.body || {});
    const result = recoverAccount(getClientIp(req), body);
    setSessionCookie(req, res, result.token);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

app.post('/api/auth/logout', (req, res, next) => {
  try {
    if (!req.headers.authorization && !verifySameOrigin(req)) {
      throw new HttpError(403, 'คำขอไม่ผ่านการตรวจสอบแหล่งที่มา');
    }
    const token = extractToken(req);
    if (token) q('DELETE FROM sessions WHERE hash=?').run(sha(token));
    clearSessionCookie(req, res);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    season: seasonAt(Date.now()).id,
    wsOnline: onlineUserCount(),
    mode: IS_PROD ? 'production' : 'development',
  });
});

/* ---------- Modular Protected & LiveOps APIs ---------- */
app.use('/api', eventsRouter);
app.use('/api', socialRouter);
app.use('/api', farmRouter);
app.use('/api', marketRouter);
app.use('/api', coopRouter);
app.use('/api', contestRouter);
app.use('/api', guildsRouter);

/* ---------- Error Handler ---------- */
app.use('/api', (err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof z.ZodError) {
    return res.status(400).json({ error: 'รูปแบบข้อมูลไม่ถูกต้อง' });
  }
  const status = err instanceof HttpError ? err.status : 500;
  if (status === 500) console.error('[server error]', err);
  res.status(status).json({ error: status === 500 ? 'เซิร์ฟเวอร์ผิดพลาด ลองใหม่อีกครั้ง' : err.message });
});

const server = http.createServer(app);
setupRealtime(server);

async function start() {
  if (IS_PROD) {
    const distDir = resolve(process.cwd(), 'dist');
    app.use('/assets', express.static(resolve(distDir, 'assets'), { maxAge: '365d', immutable: true }));
    app.use(express.static(distDir, { maxAge: '1h' }));
    app.get('*', (_req, res) => res.sendFile(resolve(distDir, 'index.html')));
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').set('Cache-Control', 'no-store').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) { return url; }
export class ErrorOverlay {}
`);
    });
    app.use((req, res, next) => {
      if (req.path === '/' || req.path === '/index.html') {
        res.setHeader('Cache-Control', 'no-store');
      }
      next();
    });
    app.use(vite.middlewares);
  }

  server.headersTimeout = 15e3;
  server.requestTimeout = 20e3;

  setInterval(() => {
    try {
      q('DELETE FROM sessions WHERE exp<?').run(Date.now());
    } catch (e) {
      console.error(e);
    }
  }, 3600e3).unref();

  const stop = () => {
    server.close(() => {
      try {
        db.close();
      } catch {
        // already closed
      }
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`สวนผักพิกเซล เซิร์ฟเวอร์ (Vite + Express + WebSocket) พร้อมที่ http://0.0.0.0:${PORT}`);
  });
}

start();
