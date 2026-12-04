// Pixel vegetable garden: the server for friends, chat, rankings, accounts and the farm save.
// No packages to install: Node 22.13 or newer (it carries its own SQLite).
//   node server.mjs        then open http://localhost:8080
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8080;
const DB_FILE = process.env.DB_FILE || resolve(HERE, 'data/farm.db');
// the game page that is served at "/" (build it with: python3 build.py)
const HTML_FILE = process.env.FARM_HTML || [resolve(HERE, 'index.html'), resolve(HERE, '../dist/index.html')].find(existsSync) || '';
// who may call the API from another address (comma separated, or * for anyone). Empty = only the page served here.
const ORIGINS = (process.env.FARM_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
const TRUST_PROXY = process.env.TRUST_PROXY === '1'; // behind a reverse proxy that sets X-Forwarded-For

let db;
try {
  mkdirSync(dirname(DB_FILE), { recursive: true });
  db = new DatabaseSync(DB_FILE);
} catch (error) {
  console.error(`[database] Cannot open SQLite database at "${DB_FILE}".`);
  console.error('[database] Check that DB_FILE points to a writable directory. On Render, attach a Persistent Disk mounted at /data.');
  console.error(error);
  process.exit(1);
}
db.exec(`
PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name_lc TEXT UNIQUE NOT NULL, uname TEXT NOT NULL, hash TEXT NOT NULL, salt TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, exp INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS profiles(user INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, look TEXT NOT NULL, stats TEXT NOT NULL, level INTEGER NOT NULL, harvest INTEGER NOT NULL, upd INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS season_pts(season INTEGER NOT NULL, user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, pts INTEGER NOT NULL, upd INTEGER NOT NULL, PRIMARY KEY(season, user));
CREATE INDEX IF NOT EXISTS season_rank ON season_pts(season, pts DESC, upd);
CREATE TABLE IF NOT EXISTS prize_claims(season INTEGER NOT NULL, user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY(season, user));
CREATE TABLE IF NOT EXISTS friends(a INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, b INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, since INTEGER NOT NULL, PRIMARY KEY(a, b));
CREATE TABLE IF NOT EXISTS friend_req(from_u INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, to_u INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, t INTEGER NOT NULL, PRIMARY KEY(from_u, to_u));
CREATE TABLE IF NOT EXISTS blocks(by_u INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, target INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY(by_u, target));
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT NOT NULL, sender INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL, t INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS msg_room ON messages(room, id);
CREATE TABLE IF NOT EXISTS chat_read(user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, room TEXT NOT NULL, last INTEGER NOT NULL, PRIMARY KEY(user, room));
CREATE TABLE IF NOT EXISTS saves(user INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, data TEXT NOT NULL, saved_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS rank_prev(kind TEXT NOT NULL, user INTEGER NOT NULL, rank INTEGER NOT NULL, PRIMARY KEY(kind, user));
CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT NOT NULL);
`);
const q = sql => db.prepare(sql);
const tx = fn => { db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };

/* ---------- seasons: a week from Monday 00:00 Bangkok time (same rule as the game) ---------- */
const DAY = 86400e3, WEEK = 7 * DAY, TZ = 7 * 3600e3;
const seasonN = ts => Math.floor((ts + TZ - 4 * DAY) / WEEK);
const SEASON_ZERO = seasonN(Date.UTC(2026, 10, 30));
const seasonAt = ts => { const n = seasonN(ts), start = n * WEEK + 4 * DAY - TZ; return { n, id: 'S' + n, no: n - SEASON_ZERO + 1, start, end: start + WEEK }; };
const GRACE = 6 * 3600e3;          // a finished season still takes the last sync for a few hours
const MIN_PTS = 100;               // points needed to get a prize
const KEEP_SEASONS = 8;
const ONLINE_MS = 90e3;

/* ---------- small helpers ---------- */
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const fail = (status, message) => { throw new HttpError(status, message); };
const num = (v, lo, hi) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; };
const BAD = ['ควย', 'หี', 'เหี้ย', 'ไอ้สัตว์', 'สัส', 'เย็ด', 'fuck', 'shit'];
const cleanText = (s, max) => {
  let t = String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim();
  t = Array.from(t).slice(0, max).join('');
  for (const w of BAD) t = t.split(w).join('*'.repeat(w.length));
  return t;
};
const ID = /^[a-z0-9]{0,16}$/;
function cleanLook(l) {
  l = l && typeof l === 'object' ? l : {};
  const id = v => (typeof v === 'string' && ID.test(v) ? v : '');
  const frame = typeof l.frame === 'string' && /^~?[a-z0-9]{0,16}$/.test(l.frame) ? l.frame : '';
  return {
    name: cleanText(l.name, 14) || 'ผู้เล่น',
    av: typeof l.av === 'string' && /^[pa]:\d{1,3}$/.test(l.av) ? l.av : 'p:28',
    frame, cover: id(l.cover), fx: id(l.fx), plate: id(l.plate), titleId: id(l.titleId), title: cleanText(l.title, 30),
    level: num(l.level, 1, 999),
  };
}
const STAT_KEYS = ['harvest', 'orders', 'fruit', 'fish', 'mine', 'forage', 'missions'];
const cleanStats = s => Object.fromEntries(STAT_KEYS.map(k => [k, num(s && s[k], 0, 1e9)]));
const json = (v, fallback) => { try { return JSON.parse(v); } catch { return fallback; } };

/* ---------- limits (kept in memory; fine for one server) ---------- */
const buckets = new Map();
function limit(key, max, ms) {
  const now = Date.now();
  let b = buckets.get(key);
  if (!b || now > b.reset) { b = { n: 0, reset: now + ms }; buckets.set(key, b); }
  if (++b.n > max) fail(429, 'ทำเร็วเกินไป รอสักครู่แล้วลองใหม่');
}
setInterval(() => { const now = Date.now(); for (const [k, b] of buckets) if (now > b.reset) buckets.delete(k); }, 60e3).unref();

/* ---------- accounts ---------- */
const hashPass = (pass, salt) => scryptSync(pass, salt, 32, { N: 16384, r: 8, p: 1 }).toString('hex');
const sha = s => createHash('sha256').update(s).digest('hex');
const SESSION_MS = 60 * DAY;
function newSession(userId) {
  const token = randomBytes(32).toString('hex');
  q('INSERT INTO sessions(hash,user,exp) VALUES(?,?,?)').run(sha(token), userId, Date.now() + SESSION_MS);
  return token;
}
function authed(req) {
  const m = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization || '');
  if (!m) fail(401, 'กรุณาเข้าสู่ระบบ');
  const row = q('SELECT s.user AS id, s.exp, u.uname, u.seen FROM sessions s JOIN users u ON u.id=s.user WHERE s.hash=?').get(sha(m[1]));
  if (!row || row.exp < Date.now()) fail(401, 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');
  const now = Date.now();
  if (now - row.seen > 30e3) q('UPDATE users SET seen=? WHERE id=?').run(now, row.id);
  limit('u:' + row.id, 400, 60e3);
  return { id: row.id, uname: row.uname, token: m[1] };
}
function register(ip, body) {
  limit('reg:' + ip, 6, 3600e3);
  const user = String(body.user || '').trim().toLowerCase(), pass = String(body.pass || '');
  if (!/^[a-z0-9_]{3,20}$/.test(user)) fail(400, 'ชื่อผู้ใช้ใช้ได้เฉพาะ a-z 0-9 และ _ ยาว 3-20 ตัว');
  if (pass.length < 6 || pass.length > 72) fail(400, 'รหัสผ่านต้องยาว 6-72 ตัว');
  if (q('SELECT 1 FROM users WHERE name_lc=?').get(user)) fail(409, 'ชื่อผู้ใช้นี้มีคนใช้แล้ว');
  const salt = randomBytes(16).toString('hex'), now = Date.now();
  let id;
  try { id = Number(q('INSERT INTO users(name_lc,uname,hash,salt,created,seen) VALUES(?,?,?,?,?,?)').run(user, user, hashPass(pass, salt), salt, now, now).lastInsertRowid); }
  catch { fail(409, 'ชื่อผู้ใช้นี้มีคนใช้แล้ว'); }
  const look = cleanLook({ name: body.name });
  q('INSERT INTO profiles(user,look,stats,level,harvest,upd) VALUES(?,?,?,?,?,?)').run(id, JSON.stringify(look), JSON.stringify(cleanStats()), look.level, 0, now);
  return { token: newSession(id), id: String(id), user };
}
function login(ip, body) {
  limit('login:' + ip, 20, 600e3);
  const user = String(body.user || '').trim().toLowerCase(), pass = String(body.pass || '');
  const row = q('SELECT id, hash, salt FROM users WHERE name_lc=?').get(user);
  // the same work either way, so a wrong name and a wrong password look alike
  const given = Buffer.from(hashPass(pass.slice(0, 72), row ? row.salt : 'x'.repeat(32)), 'hex');
  const want = Buffer.from(row ? row.hash : '0'.repeat(64), 'hex');
  if (!row || !timingSafeEqual(given, want)) fail(401, 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
  limit('login-ok:' + row.id, 30, 600e3);
  return { token: newSession(row.id), id: String(row.id), user };
}

/* ---------- people ---------- */
const profileOf = id => {
  const p = q('SELECT p.look, p.stats, p.level, u.seen FROM profiles p JOIN users u ON u.id=p.user WHERE p.user=?').get(id);
  return p ? { id: String(id), look: json(p.look, cleanLook()), stats: json(p.stats, cleanStats()), level: p.level, online: Date.now() - p.seen < ONLINE_MS } : null;
};
const pub = id => { const p = profileOf(id); return p && { id: p.id, look: p.look, level: p.level, online: p.online }; };
const isBlocked = (a, b) => !!q('SELECT 1 FROM blocks WHERE (by_u=? AND target=?) OR (by_u=? AND target=?)').get(a, b, b, a);
const pairKey = (a, b) => (a < b ? a + ':' + b : b + ':' + a);
const friendRow = (a, b) => q('SELECT since FROM friends WHERE a=? AND b=?').get(Math.min(a, b), Math.max(a, b));
const userId = v => { const n = Number(v); return Number.isInteger(n) && n > 0 && n < 2 ** 31 ? n : fail(400, 'ไม่พบผู้เล่น'); };
const mustExist = id => q('SELECT 1 FROM users WHERE id=?').get(id) || fail(404, 'ไม่พบผู้เล่นคนนี้');

function syncProfile(me, body) {
  const now = Date.now(), look = cleanLook({ ...body.look, level: body.level }), stats = cleanStats(body.stats);
  q('INSERT INTO profiles(user,look,stats,level,harvest,upd) VALUES(?,?,?,?,?,?) ON CONFLICT(user) DO UPDATE SET look=excluded.look, stats=excluded.stats, level=excluded.level, harvest=excluded.harvest, upd=excluded.upd')
    .run(me, JSON.stringify(look), JSON.stringify(stats), look.level, stats.harvest, now);
  // season points only go up, and only as fast as a person could earn them
  const cur = seasonAt(now), setPts = (season, claimed) => {
    const old = q('SELECT pts, upd FROM season_pts WHERE season=? AND user=?').get(season.n, me);
    const base = old ? old.pts : 0, dt = old ? Math.max(0, (now - old.upd) / 1000) : 0;
    const allowed = base + Math.max(300, Math.floor(dt * 12));
    const next = Math.max(base, Math.min(num(claimed, 0, 1e7), allowed));
    if (!old) q('INSERT INTO season_pts(season,user,pts,upd) VALUES(?,?,?,?)').run(season.n, me, next, now);
    else if (next > base) q('UPDATE season_pts SET pts=?, upd=? WHERE season=? AND user=?').run(next, now, season.n, me);
  };
  const s = body.season;
  if (s && s.id === cur.id) setPts(cur, s.pts);
  // the finishing touch for last week, if this player was offline when it ended
  const prev = seasonAt(cur.start - 1);
  if (now < cur.start + GRACE) for (const p of Array.isArray(body.past) ? body.past.slice(0, 3) : []) if (p && p.id === prev.id) setPts(prev, p.pts);
  return { ok: true };
}
function view(me, id) {
  const p = profileOf(id);
  if (!p) fail(404, 'ไม่พบผู้เล่นคนนี้');
  if (id !== me && isBlocked(me, id)) fail(404, 'ไม่พบผู้เล่นคนนี้');
  let state = 'none', since = 0;
  if (id === me) state = 'me';
  else if (friendRow(me, id)) { state = 'friend'; since = friendRow(me, id).since; }
  else if (q('SELECT 1 FROM friend_req WHERE from_u=? AND to_u=?').get(me, id)) state = 'sent';
  else if (q('SELECT 1 FROM friend_req WHERE from_u=? AND to_u=?').get(id, me)) state = 'incoming';
  return { ...p, state, since };
}
function search(me, text) {
  const t = cleanText(text, 20).toLowerCase();
  const rows = q(`SELECT p.user FROM profiles p JOIN users u ON u.id=p.user WHERE p.user<>? AND ${t ? "(u.name_lc LIKE ? ESCAPE '\\' OR lower(json_extract(p.look,'$.name')) LIKE ? ESCAPE '\\')" : '1=1'}
    AND p.user NOT IN (SELECT b FROM friends WHERE a=? UNION SELECT a FROM friends WHERE b=?) AND p.user NOT IN (SELECT target FROM blocks WHERE by_u=? UNION SELECT by_u FROM blocks WHERE target=?)${t ? '' : ' AND p.user NOT IN (SELECT to_u FROM friend_req WHERE from_u=? UNION SELECT from_u FROM friend_req WHERE to_u=?)'}
    ORDER BY ${t ? 'p.level DESC' : 'ABS(p.level - (SELECT level FROM profiles WHERE user=?)) ASC, u.seen DESC'} LIMIT ${t ? 12 : 6}`)
    .all(...(t ? [me, '%' + t.replace(/[\\%_]/g, '\\$&') + '%', '%' + t.replace(/[\\%_]/g, '\\$&') + '%'] : [me]), me, me, me, me, ...(t ? [] : [me, me, me]));
  return { players: rows.map(r => pub(r.user)) };
}
function friendsList(me) {
  const ids = q('SELECT CASE WHEN a=? THEN b ELSE a END AS id, since FROM friends WHERE a=? OR b=?').all(me, me, me);
  const friends = ids.map(r => ({ ...pub(r.id), since: r.since })).filter(p => p.id);
  const incoming = q('SELECT from_u AS id FROM friend_req WHERE to_u=? ORDER BY t DESC LIMIT 50').all(me).map(r => pub(r.id)).filter(Boolean);
  const outgoing = q('SELECT to_u AS id FROM friend_req WHERE from_u=? ORDER BY t DESC LIMIT 50').all(me).map(r => pub(r.id)).filter(Boolean);
  return { friends, incoming, outgoing };
}
function friendRequest(me, id) {
  if (id === me) fail(400, 'เพิ่มตัวเองเป็นเพื่อนไม่ได้');
  mustExist(id);
  if (isBlocked(me, id)) fail(403, 'ส่งคำขอให้คนนี้ไม่ได้');
  if (friendRow(me, id)) return { ok: true };
  limit('freq:' + me, 30, 3600e3);
  if (q('SELECT 1 FROM friend_req WHERE from_u=? AND to_u=?').get(id, me)) return friendAccept(me, id);
  if (q('SELECT COUNT(*) AS n FROM friends WHERE a=? OR b=?').get(me, me).n >= 200) fail(400, 'มีเพื่อนครบ 200 คนแล้ว');
  if (q('SELECT COUNT(*) AS n FROM friend_req WHERE from_u=?').get(me).n >= 50) fail(400, 'มีคำขอที่รอตอบรับมากเกินไป');
  q('INSERT OR IGNORE INTO friend_req(from_u,to_u,t) VALUES(?,?,?)').run(me, id, Date.now());
  return { ok: true };
}
function friendAccept(me, id) {
  tx(() => {
    const had = q('DELETE FROM friend_req WHERE from_u=? AND to_u=?').run(id, me).changes;
    if (!had && !friendRow(me, id)) fail(404, 'ไม่มีคำขอจากคนนี้');
    q('DELETE FROM friend_req WHERE from_u=? AND to_u=?').run(me, id);
    q('INSERT OR IGNORE INTO friends(a,b,since) VALUES(?,?,?)').run(Math.min(me, id), Math.max(me, id), Date.now());
  });
  return { ok: true };
}
function dropFriend(me, id) {
  q('DELETE FROM friends WHERE a=? AND b=?').run(Math.min(me, id), Math.max(me, id));
  q('DELETE FROM friend_req WHERE (from_u=? AND to_u=?) OR (from_u=? AND to_u=?)').run(me, id, id, me);
}
function friendRemove(me, id) {
  tx(() => dropFriend(me, id));
  return { ok: true };
}
function block(me, id) {
  if (id === me) fail(400, 'บล็อกตัวเองไม่ได้');
  mustExist(id);
  tx(() => { dropFriend(me, id); q('INSERT OR IGNORE INTO blocks(by_u,target) VALUES(?,?)').run(me, id); });
  return { ok: true };
}

/* ---------- chat ---------- */
const roomOf = (me, room) => {
  if (room === 'lobby') return 'lobby';
  const other = userId(room);
  mustExist(other);
  if (other === me) fail(400, 'คุยกับตัวเองไม่ได้');
  if (isBlocked(me, other)) fail(403, 'คุยกับคนนี้ไม่ได้');
  if (!friendRow(me, other)) fail(403, 'ต้องเป็นเพื่อนกันก่อนจึงแชทส่วนตัวได้');
  return 'dm:' + pairKey(me, other);
};
function thread(me, room, after) {
  const key = roomOf(me, room), lobby = room === 'lobby';
  after = num(after, 0, 2 ** 40);
  let rows = q('SELECT id, sender, text, t FROM messages WHERE room=? AND id>? ORDER BY id DESC LIMIT 60').all(key, after).reverse();
  if (lobby) rows = rows.filter(m => m.sender === me || !isBlocked(me, m.sender));
  const last = rows.length ? rows[rows.length - 1].id : after;
  if (!lobby && last > after) q('INSERT INTO chat_read(user,room,last) VALUES(?,?,?) ON CONFLICT(user,room) DO UPDATE SET last=MAX(last, excluded.last)').run(me, key, last);
  const looks = new Map();
  const lookOf = id => { if (!looks.has(id)) looks.set(id, (profileOf(id) || {}).look || null); return looks.get(id); };
  return { rows: rows.map(m => ({ id: m.id, from: m.sender === me ? 'me' : String(m.sender), t: m.t, x: m.text, ...(lobby && m.sender !== me ? { look: lookOf(m.sender) } : {}) })), last };
}
function send(me, room, text) {
  const key = roomOf(me, room), t = cleanText(text, 120);
  if (!t) fail(400, 'ข้อความว่างเปล่า');
  limit('chat:' + me, 25, 60e3);
  const now = Date.now();
  q('INSERT INTO messages(room,sender,text,t) VALUES(?,?,?,?)').run(key, me, t, now);
  // old messages go away so the file stays small
  if (key === 'lobby') q('DELETE FROM messages WHERE room=? AND id<=(SELECT id FROM messages WHERE room=? ORDER BY id DESC LIMIT 1 OFFSET 400)').run(key, key);
  else q('DELETE FROM messages WHERE room=? AND id<=(SELECT id FROM messages WHERE room=? ORDER BY id DESC LIMIT 1 OFFSET 300)').run(key, key);
  return { ok: true };
}
function chats(me) {
  const lobbyLast = q('SELECT text FROM messages WHERE room=\'lobby\' ORDER BY id DESC LIMIT 1').get();
  const online = q('SELECT COUNT(*) AS n FROM users WHERE seen>?').get(Date.now() - ONLINE_MS).n;
  const rooms = q("SELECT DISTINCT room FROM messages WHERE room LIKE 'dm:%' AND (room LIKE ? OR room LIKE ?)").all('dm:' + me + ':%', 'dm:%:' + me);
  const rows = [];
  for (const { room } of rooms) {
    const [a, b] = room.slice(3).split(':').map(Number), other = a === me ? b : a;
    if (isBlocked(me, other)) continue;
    const p = pub(other);
    if (!p) continue;
    const last = q('SELECT text, t FROM messages WHERE room=? ORDER BY id DESC LIMIT 1').get(room);
    const read = (q('SELECT last FROM chat_read WHERE user=? AND room=?').get(me, room) || { last: 0 }).last;
    const unread = q('SELECT COUNT(*) AS n FROM messages WHERE room=? AND sender<>? AND id>?').get(room, me, read).n;
    rows.push({ ...p, last: last.text, at: last.t, unread });
  }
  rows.sort((x, y) => y.at - x.at);
  return { lobby: { last: lobbyLast ? lobbyLast.text : '', online }, rows: rows.slice(0, 50) };
}

/* ---------- rankings and prizes ---------- */
const BOARD_SQL = {
  level: 'SELECT user, level*1000000 + MIN(999, harvest/1000) AS score, upd FROM profiles',
  harvest: 'SELECT user, harvest AS score, upd FROM profiles',
};
function board(me, kind) {
  const now = Date.now(), cur = seasonAt(now);
  let rows, mine;
  const season = kind === 'season';
  const base = season ? 'SELECT user, pts AS score, upd FROM season_pts WHERE season=? AND pts>0' : BOARD_SQL[kind] || fail(400, 'ไม่รู้จักอันดับนี้');
  const args = season ? [cur.n] : [];
  rows = q(base + ' ORDER BY score DESC, upd ASC LIMIT 50').all(...args);
  const prev = new Map(q('SELECT user, rank FROM rank_prev WHERE kind=?').all(kind).map(r => [r.user, r.rank]));
  const rank = (score, upd) => 1 + q('SELECT COUNT(*) AS n FROM (' + base + ') WHERE score>? OR (score=? AND upd<?)').get(...args, score, score, upd).n;
  let out = rows.map((r, i) => ({ id: String(r.user), look: (profileOf(r.user) || {}).look, score: r.score, rank: i + 1, move: prev.has(r.user) ? prev.get(r.user) - (i + 1) : 0, me: r.user === me || undefined }));
  if (!out.some(r => r.me)) {
    const my = season ? q('SELECT pts AS score, upd FROM season_pts WHERE season=? AND user=?').get(cur.n, me) : q(BOARD_SQL[kind].replace('SELECT user,', 'SELECT') + ' WHERE user=?').get(me);
    if (my) { const rk = rank(my.score, my.upd); mine = { id: String(me), look: (profileOf(me) || {}).look, score: my.score, rank: rk, move: prev.has(me) ? prev.get(me) - rk : 0, me: true }; }
  } else mine = out.find(r => r.me);
  out = out.filter(r => r.look);
  // once a day remember the order, so the arrows show how far each player moved
  const key = 'snap:' + kind, at = Number((q('SELECT v FROM meta WHERE k=?').get(key) || { v: 0 }).v);
  if (now - at > DAY) tx(() => {
    q('DELETE FROM rank_prev WHERE kind=?').run(kind);
    const ins = q('INSERT INTO rank_prev(kind,user,rank) VALUES(?,?,?)');
    q(base + ' ORDER BY score DESC, upd ASC LIMIT 200').all(...args).forEach((r, i) => ins.run(kind, r.user, i + 1));
    q('INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(key, String(now));
  });
  return { kind, season: cur, rows: out, me: mine || null };
}
function prizes(me) {
  const now = Date.now(), cur = seasonAt(now), out = [];
  for (let n = cur.n - 1; n >= cur.n - KEEP_SEASONS; n--) {
    const s = seasonAt(n * WEEK + 4 * DAY - TZ + 1);
    if (now < s.end + GRACE) continue;
    const mine = q('SELECT pts, upd FROM season_pts WHERE season=? AND user=?').get(n, me);
    if (!mine || mine.pts < MIN_PTS || q('SELECT 1 FROM prize_claims WHERE season=? AND user=?').get(n, me)) continue;
    const rank = 1 + q('SELECT COUNT(*) AS c FROM season_pts WHERE season=? AND pts>0 AND (pts>? OR (pts=? AND upd<?))').get(n, mine.pts, mine.pts, mine.upd).c;
    out.push({ season: 'S' + n, rank, pts: mine.pts });
  }
  return { prizes: out };
}
function claim(me, season) {
  if (!/^S\d{1,6}$/.test(String(season))) fail(400, 'ไม่พบรางวัล');
  if (!prizes(me).prizes.some(p => p.season === season)) fail(409, 'ไม่มีรางวัลให้รับ หรือรับไปแล้ว');
  q('INSERT INTO prize_claims(season,user) VALUES(?,?)').run(Number(season.slice(1)), me);
  return { ok: true };
}

/* ---------- the farm itself ---------- */
function loadSave(me) {
  const r = q('SELECT data FROM saves WHERE user=?').get(me);
  return { data: r ? json(r.data, null) : null };
}
function putSave(me, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.savedAt !== 'number') fail(400, 'ข้อมูลฟาร์มไม่ถูกต้อง');
  limit('save:' + me, 120, 60e3);
  const data = JSON.stringify(body);
  if (data.length > 900e3) fail(413, 'ข้อมูลฟาร์มใหญ่เกินไป');
  q('INSERT INTO saves(user,data,saved_at) VALUES(?,?,?) ON CONFLICT(user) DO UPDATE SET data=excluded.data, saved_at=excluded.saved_at').run(me, data, Date.now());
  return { ok: true };
}

/* ---------- routing ---------- */
const ROUTES = [
  ['POST', /^\/api\/auth\/register$/, (c, b) => register(c.ip, b), false],
  ['POST', /^\/api\/auth\/login$/, (c, b) => login(c.ip, b), false],
  ['POST', /^\/api\/auth\/logout$/, c => { q('DELETE FROM sessions WHERE hash=?').run(sha(c.user.token)); return { ok: true }; }],
  ['PUT', /^\/api\/profile$/, (c, b) => syncProfile(c.user.id, b)],
  ['GET', /^\/api\/player\/(\d+)$/, (c, b, m) => view(c.user.id, userId(m[1]))],
  ['GET', /^\/api\/players$/, c => search(c.user.id, c.url.searchParams.get('q'))],
  ['GET', /^\/api\/friends$/, c => friendsList(c.user.id)],
  ['POST', /^\/api\/friends\/request$/, (c, b) => friendRequest(c.user.id, userId(b.id))],
  ['POST', /^\/api\/friends\/accept$/, (c, b) => friendAccept(c.user.id, userId(b.id))],
  ['POST', /^\/api\/friends\/remove$/, (c, b) => friendRemove(c.user.id, userId(b.id))],
  ['POST', /^\/api\/block$/, (c, b) => block(c.user.id, userId(b.id))],
  ['GET', /^\/api\/chats$/, c => chats(c.user.id)],
  ['GET', /^\/api\/chat\/(lobby|\d+)$/, (c, b, m) => thread(c.user.id, m[1], c.url.searchParams.get('after'))],
  ['POST', /^\/api\/chat\/(lobby|\d+)$/, (c, b, m) => send(c.user.id, m[1], b.text)],
  ['GET', /^\/api\/board$/, c => board(c.user.id, c.url.searchParams.get('kind') || 'season')],
  ['GET', /^\/api\/prizes$/, c => prizes(c.user.id)],
  ['POST', /^\/api\/prizes\/claim$/, (c, b) => claim(c.user.id, b.season)],
  ['GET', /^\/api\/save$/, c => loadSave(c.user.id)],
  ['PUT', /^\/api\/save$/, (c, b) => putSave(c.user.id, b)],
  ['GET', /^\/api\/health$/, () => ({ ok: true, season: seasonAt(Date.now()).id }), false],
];
const readBody = (req, max) => new Promise((ok, no) => {
  const parts = []; let size = 0;
  req.on('data', d => { size += d.length; if (size > max) { no(new HttpError(413, 'ข้อมูลใหญ่เกินไป')); req.destroy(); } else parts.push(d); });
  req.on('end', () => { try { ok(parts.length ? JSON.parse(Buffer.concat(parts).toString('utf8')) : {}); } catch { no(new HttpError(400, 'รูปแบบข้อมูลไม่ถูกต้อง')); } });
  req.on('error', no);
});
const clientIp = req => (TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || '?';
function cors(req, res) {
  const origin = req.headers.origin;
  if (!origin) return;
  if (ORIGINS.includes('*') || ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', ORIGINS.includes('*') ? '*' : origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '600');
  }
}
const send_ = (res, status, body, type = 'application/json; charset=utf-8', extra = {}) => {
  const data = typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(data), 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', ...extra });
  res.end(data);
};
let page = null;
function gamePage() {
  if (page) return page;
  if (!HTML_FILE) return null;
  // the page learns where its server is: the same address it came from
  page = readFileSync(HTML_FILE, 'utf8').replace(/<body[^>]*>/, m => m + '\n<script>window.FARM_API="";</script>');
  return page;
}
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

const server = http.createServer(async (req, res) => {
  const ip = clientIp(req);
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) {
      cors(req, res);
      if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
      const route = ROUTES.find(r => r[0] === req.method && r[1].test(url.pathname));
      if (!route) fail(404, 'ไม่พบหน้านี้');
      limit('ip:' + ip, 600, 60e3);
      const ctx = { ip, url, user: null };
      if (route[3] !== false) ctx.user = authed(req);
      const body = req.method === 'GET' ? {} : await readBody(req, url.pathname === '/api/save' ? 1e6 : 16e3);
      const m = route[1].exec(url.pathname);
      send_(res, 200, route[2](ctx, body, m), undefined, { 'Cache-Control': 'no-store' });
      return;
    }
    if ((req.method === 'GET' || req.method === 'HEAD') && (url.pathname === '/' || url.pathname === '/index.html')) {
      const html = gamePage();
      if (!html) return send_(res, 404, 'ยังไม่มีไฟล์เกม (index.html) รัน python3 build.py ก่อน', 'text/plain; charset=utf-8');
      return send_(res, 200, html, 'text/html; charset=utf-8', { 'Content-Security-Policy': CSP, 'Cache-Control': 'no-cache' });
    }
    send_(res, 404, 'ไม่พบหน้านี้', 'text/plain; charset=utf-8');
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (status === 500) console.error(e);
    if (!res.headersSent) send_(res, status, { error: status === 500 ? 'เซิร์ฟเวอร์ผิดพลาด ลองใหม่อีกครั้ง' : e.message });
  }
});
server.headersTimeout = 15e3;
server.requestTimeout = 20e3;

// every so often: forget old logins
setInterval(() => { try { q('DELETE FROM sessions WHERE exp<?').run(Date.now()); } catch (e) { console.error(e); } }, 3600e3).unref();
const stop = () => { server.close(() => { try { db.close(); } catch { /* already closed */ } process.exit(0); }); setTimeout(() => process.exit(0), 3000).unref(); };
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
server.listen(PORT, '0.0.0.0', () => console.log('สวนผักพิกเซล เซิร์ฟเวอร์พร้อมที่ http://0.0.0.0:' + PORT + (HTML_FILE ? '' : '  (ยังไม่พบ index.html)')));
