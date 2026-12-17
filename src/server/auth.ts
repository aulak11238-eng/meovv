import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { q } from './db.js';
import { DAY } from './config/gameCatalog.js';

export class HttpError extends Error {
  status: number;
  extra?: Record<string, unknown>;
  constructor(status: number, message: string, extra?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export const fail = (status: number, message: string, extra?: Record<string, unknown>): never => {
  throw new HttpError(status, message, extra);
};

export const num = (v: unknown, lo: number, hi: number): number => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo;
};

const BAD = ['ควย', 'หี', 'เหี้ย', 'ไอ้สัตว์', 'สัส', 'เย็ด', 'fuck', 'shit'];

export function cleanText(s: unknown, max: number): string {
  let t = String(s ?? '')
    .replace(/[\u0000-\u001f\u007f<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  t = Array.from(t).slice(0, max).join('');
  for (const w of BAD) {
    t = t.split(w).join('*'.repeat(w.length));
  }
  return t;
}

const ID_RE = /^[a-z0-9]{0,16}$/;

export interface LookData {
  name: string;
  av: string;
  frame: string;
  cover: string;
  fx: string;
  plate: string;
  titleId: string;
  title: string;
  level: number;
}

export function cleanLook(l?: any): LookData {
  const src = l && typeof l === 'object' ? l : {};
  const id = (v: unknown) => (typeof v === 'string' && ID_RE.test(v) ? v : '');
  const frame = typeof src.frame === 'string' && /^~?[a-z0-9]{0,16}$/.test(src.frame) ? src.frame : '';
  return {
    name: cleanText(src.name, 14) || 'ผู้เล่น',
    av: typeof src.av === 'string' && /^[pa]:\d{1,3}$/.test(src.av) ? src.av : 'p:28',
    frame,
    cover: id(src.cover),
    fx: id(src.fx),
    plate: id(src.plate),
    titleId: id(src.titleId),
    title: cleanText(src.title, 30),
    level: num(src.level, 1, 999),
  };
}

export const STAT_KEYS = ['harvest', 'orders', 'fruit', 'fish', 'mine', 'forage', 'missions'] as const;
export type StatsData = Record<(typeof STAT_KEYS)[number], number>;

export const cleanStats = (s?: any): StatsData =>
  Object.fromEntries(STAT_KEYS.map((k) => [k, num(s && s[k], 0, 1e9)])) as StatsData;

export function safeJson<T>(v: string, fallback: T): T {
  try {
    return JSON.parse(v) as T;
  } catch {
    return fallback;
  }
}

/* ---------- Rate Limiter (pluggable store ready for Redis) ---------- */
const buckets = new Map<string, { n: number; reset: number }>();

export function limit(key: string, max: number, ms: number): void {
  const now = Date.now();
  let b = buckets.get(key);
  if (!b || now > b.reset) {
    b = { n: 0, reset: now + ms };
    buckets.set(key, b);
  }
  if (++b.n > max) {
    fail(429, 'ทำเร็วเกินไป รอสักครู่แล้วลองใหม่');
  }
}

setInterval(() => {
  const now = Date.now();
  for (const [k, b] of buckets) {
    if (now > b.reset) buckets.delete(k);
  }
}, 60e3).unref();

/* ---------- Password & Session Auth ---------- */
const SESSION_MS = 60 * DAY;
export const SESSION_COOKIE = 'pvg_sid';

const hashPass = (pass: string, salt: string) =>
  scryptSync(pass, salt, 32, { N: 16384, r: 8, p: 1 }).toString('hex');

export const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export function newSession(userId: number): string {
  const token = randomBytes(32).toString('hex');
  q('INSERT INTO sessions(hash,user,exp) VALUES(?,?,?)').run(sha(token), userId, Date.now() + SESSION_MS);
  return token;
}

export function parseCookies(req: Request): Record<string, string> {
  const raw = req.headers.cookie || '';
  const out: Record<string, string> = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export function isSecureReq(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return req.secure || proto === 'https';
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const secure = isSecureReq(req);
  const attrs = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(SESSION_MS / 1000)}`,
    secure ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const secure = isSecureReq(req);
  const attrs = [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    secure ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function verifySameOrigin(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export interface AuthedUser {
  id: number;
  uname: string;
  token: string;
}

export function authenticateToken(token: string): AuthedUser | null {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const row = q(
    'SELECT s.user AS id, s.exp, u.uname, u.seen FROM sessions s JOIN users u ON u.id=s.user WHERE s.hash=?',
  ).get(sha(token)) as { id: number; exp: number; uname: string; seen: number } | undefined;
  if (!row || row.exp < Date.now()) return null;
  const now = Date.now();
  if (now - row.seen > 30e3) q('UPDATE users SET seen=? WHERE id=?').run(now, row.id);
  return { id: row.id, uname: row.uname, token };
}

export function extractToken(req: Request): string {
  const m = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization || '');
  if (m) return m[1];
  const cookies = parseCookies(req);
  return cookies[SESSION_COOKIE] || '';
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) return next(new HttpError(401, 'กรุณาเข้าสู่ระบบ'));
  const user = authenticateToken(token);
  if (!user) return next(new HttpError(401, 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่'));
  // If authenticated solely via cookie on mutation, enforce origin match
  if (!req.headers.authorization && req.method !== 'GET' && !verifySameOrigin(req)) {
    return next(new HttpError(403, 'คำขอไม่ผ่านการตรวจสอบแหล่งที่มา'));
  }
  limit('u:' + user.id, 500, 60e3);
  (req as Request & { user?: AuthedUser }).user = user;
  next();
}

export function registerUser(ip: string, body: { user: string; pass: string; name?: string }) {
  limit('reg:' + ip, 10, 3600e3);
  const user = String(body.user || '').trim().toLowerCase();
  const pass = String(body.pass || '');
  if (!/^[a-z0-9_]{3,20}$/.test(user)) fail(400, 'ชื่อผู้ใช้ใช้ได้เฉพาะ a-z 0-9 และ _ ยาว 3-20 ตัว');
  if (pass.length < 6 || pass.length > 72) fail(400, 'รหัสผ่านต้องยาว 6-72 ตัว');
  if (q('SELECT 1 FROM users WHERE name_lc=?').get(user)) fail(409, 'ชื่อผู้ใช้นี้มีคนใช้แล้ว');
  const salt = randomBytes(16).toString('hex');
  const now = Date.now();
  let id: number;
  try {
    id = Number(
      q('INSERT INTO users(name_lc,uname,hash,salt,created,seen) VALUES(?,?,?,?,?,?)').run(
        user,
        user,
        hashPass(pass, salt),
        salt,
        now,
        now,
      ).lastInsertRowid,
    );
  } catch {
    fail(409, 'ชื่อผู้ใช้นี้มีคนใช้แล้ว');
    return null as never;
  }
  const look = cleanLook({ name: body.name });
  q('INSERT INTO profiles(user,look,stats,level,harvest,upd) VALUES(?,?,?,?,?,?)').run(
    id,
    JSON.stringify(look),
    JSON.stringify(cleanStats()),
    look.level,
    0,
    now,
  );
  return { token: newSession(id), id: String(id), user };
}

export function loginUser(ip: string, body: { user: string; pass: string }) {
  limit('login:' + ip, 25, 600e3);
  const user = String(body.user || '').trim().toLowerCase();
  const pass = String(body.pass || '');
  const row = q('SELECT id, hash, salt FROM users WHERE name_lc=?').get(user) as
    | { id: number; hash: string; salt: string }
    | undefined;
  const given = Buffer.from(hashPass(pass.slice(0, 72), row ? row.salt : 'x'.repeat(32)), 'hex');
  const want = Buffer.from(row ? row.hash : '0'.repeat(64), 'hex');
  if (!row || !timingSafeEqual(given, want)) throw new HttpError(401, 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
  limit('login-ok:' + row.id, 30, 600e3);
  return { token: newSession(row.id), id: String(row.id), user };
}

export function hasRecoveryPin(userId: number): boolean {
  const row = q('SELECT recovery_hash FROM users WHERE id=?').get(userId) as { recovery_hash?: string } | undefined;
  return !!(row && row.recovery_hash);
}

export function setRecoveryPin(userId: number, pin: string): void {
  const cleanPin = String(pin || '').trim();
  if (cleanPin.length < 4 || cleanPin.length > 24) {
    throw new HttpError(400, 'รหัสกู้คืนต้องยาว 4-24 ตัว');
  }
  const salt = randomBytes(16).toString('hex');
  q('UPDATE users SET recovery_hash=?, recovery_salt=? WHERE id=?').run(hashPass(cleanPin, salt), salt, userId);
}

export function recoverAccount(ip: string, body: { user: string; pin: string; newPass: string }) {
  limit('recover:' + ip, 10, 600e3);
  const user = String(body.user || '').trim().toLowerCase();
  const cleanPin = String(body.pin || '').trim();
  const newPass = String(body.newPass || '');
  if (!/^[a-z0-9_]{3,20}$/.test(user)) throw new HttpError(400, 'ชื่อผู้ใช้ไม่ถูกต้อง');
  if (cleanPin.length < 4 || cleanPin.length > 24) throw new HttpError(400, 'รหัสกู้คืนไม่ถูกต้อง');
  if (newPass.length < 6 || newPass.length > 72) throw new HttpError(400, 'รหัสผ่านใหม่ต้องยาว 6-72 ตัว');

  const row = q('SELECT id, recovery_hash, recovery_salt FROM users WHERE name_lc=?').get(user) as
    | { id: number; recovery_hash: string; recovery_salt: string }
    | undefined;
  const given = Buffer.from(hashPass(cleanPin, row && row.recovery_salt ? row.recovery_salt : 'x'.repeat(32)), 'hex');
  const want = Buffer.from(row && row.recovery_hash ? row.recovery_hash : '0'.repeat(64), 'hex');
  if (!row || !row.recovery_hash || !timingSafeEqual(given, want)) {
    throw new HttpError(401, 'ชื่อผู้ใช้หรือรหัสกู้คืนไม่ถูกต้อง');
  }

  const newSalt = randomBytes(16).toString('hex');
  q('UPDATE users SET hash=?, salt=? WHERE id=?').run(hashPass(newPass, newSalt), newSalt, row.id);
  q('DELETE FROM sessions WHERE user=?').run(row.id);
  return { token: newSession(row.id), id: String(row.id), user };
}

export function getClientIp(req: Request): string {
  const trust = process.env.TRUST_PROXY !== '0';
  if (trust) {
    const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (xff) return xff;
  }
  return req.socket.remoteAddress || '?';
}
