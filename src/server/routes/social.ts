import { Router } from 'express';
import { z } from 'zod';
import { q, tx } from '../db.js';
import {
  type AuthedUser,
  cleanLook,
  cleanStats,
  cleanText,
  fail,
  limit,
  num,
  requireAuth,
  safeJson,
} from '../auth.js';
import {
  calcPrizeCoins,
  DAY,
  GRACE,
  KEEP_SEASONS,
  MIN_PTS,
  ONLINE_MS,
  prizeForRank,
  seasonAt,
  WEEK,
  TZ,
} from '../config/gameCatalog.js';
import { broadcastRoom, isUserOnlineWs, onlineUserCount, sendToUser } from '../realtime.js';

type AuthedReq = Express.Request & { user?: AuthedUser };

export const profileOf = (id: number) => {
  const p = q('SELECT p.look, p.stats, p.level, u.seen FROM profiles p JOIN users u ON u.id=p.user WHERE p.user=?').get(id) as
    | { look: string; stats: string; level: number; seen: number }
    | undefined;
  if (!p) return null;
  return {
    id: String(id),
    look: safeJson(p.look, cleanLook()),
    stats: safeJson(p.stats, cleanStats()),
    level: p.level,
    online: isUserOnlineWs(id) || Date.now() - p.seen < ONLINE_MS,
  };
};

export const pubProfile = (id: number) => {
  const p = profileOf(id);
  return p && { id: p.id, look: p.look, level: p.level, online: p.online };
};

export const isBlocked = (a: number, b: number) =>
  !!q('SELECT 1 FROM blocks WHERE (by_u=? AND target=?) OR (by_u=? AND target=?)').get(a, b, b, a);

export const pairKey = (a: number, b: number) => (a < b ? a + ':' + b : b + ':' + a);

export const friendRow = (a: number, b: number) =>
  q('SELECT since FROM friends WHERE a=? AND b=?').get(Math.min(a, b), Math.max(a, b)) as { since: number } | undefined;

export const parseUserId = (v: unknown): number => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 && n < 2 ** 31 ? n : fail(400, 'ไม่พบผู้เล่น');
};

export const mustExist = (id: number) =>
  q('SELECT 1 FROM users WHERE id=?').get(id) || fail(404, 'ไม่พบผู้เล่นคนนี้');

function dropFriend(me: number, id: number) {
  q('DELETE FROM friends WHERE a=? AND b=?').run(Math.min(me, id), Math.max(me, id));
  q('DELETE FROM friend_req WHERE (from_u=? AND to_u=?) OR (from_u=? AND to_u=?)').run(me, id, id, me);
}

function friendAccept(me: number, id: number) {
  tx(() => {
    const had = q('DELETE FROM friend_req WHERE from_u=? AND to_u=?').run(id, me).changes;
    if (!had && !friendRow(me, id)) fail(404, 'ไม่มีคำขอจากคนนี้');
    q('DELETE FROM friend_req WHERE from_u=? AND to_u=?').run(me, id);
    q('INSERT OR IGNORE INTO friends(a,b,since) VALUES(?,?,?)').run(Math.min(me, id), Math.max(me, id), Date.now());
  });
  sendToUser(id, 'friend:accepted', { by: pubProfile(me) });
  return { ok: true };
}

function listUnclaimedPrizes(me: number) {
  const now = Date.now();
  const cur = seasonAt(now);
  const out: { season: string; rank: number; pts: number; coins: number; fert: number; cos: string[] }[] = [];
  const prof = profileOf(me);
  const level = prof ? prof.level : 1;

  for (let n = cur.n - 1; n >= cur.n - KEEP_SEASONS; n--) {
    const s = seasonAt(n * WEEK + 4 * DAY - TZ + 1);
    if (now < s.end + GRACE) continue;
    const mine = q('SELECT pts, upd FROM season_pts WHERE season=? AND user=?').get(n, me) as
      | { pts: number; upd: number }
      | undefined;
    if (!mine || mine.pts < MIN_PTS || q('SELECT 1 FROM prize_claims WHERE season=? AND user=?').get(n, me)) {
      continue;
    }
    const rank =
      1 +
      (
        q('SELECT COUNT(*) AS c FROM season_pts WHERE season=? AND pts>0 AND (pts>? OR (pts=? AND upd<?))').get(
          n,
          mine.pts,
          mine.pts,
          mine.upd,
        ) as { c: number }
      ).c;
    const tier = prizeForRank(rank);
    out.push({
      season: 'S' + n,
      rank,
      pts: mine.pts,
      coins: tier ? calcPrizeCoins(tier, level) : 0,
      fert: tier ? tier.fert : 0,
      cos: tier ? tier.cos : [],
    });
  }
  return out;
}

const roomKeyOf = (me: number, room: string) => {
  if (room === 'lobby') return 'lobby';
  if (/^g\d+$/.test(room)) {
    const guildId = parseUserId(room.slice(1));
    const mem = q('SELECT 1 FROM guild_members WHERE guild_id=? AND user=?').get(guildId, me);
    if (!mem) fail(403, 'ต้องเป็นสมาชิกสมาคมนี้ก่อนจึงคุยในแชทสมาคมได้');
    return 'guild:' + guildId;
  }
  const other = parseUserId(room);
  mustExist(other);
  if (other === me) fail(400, 'คุยกับตัวเองไม่ได้');
  if (isBlocked(me, other)) fail(403, 'คุยกับคนนี้ไม่ได้');
  if (!friendRow(me, other)) fail(403, 'ต้องเป็นเพื่อนกันก่อนจึงแชทส่วนตัวได้');
  return 'dm:' + pairKey(me, other);
};

export const socialRouter = Router();
socialRouter.use(requireAuth as any);

const syncSchema = z.object({
  look: z.record(z.string(), z.unknown()).optional(),
  level: z.number().optional(),
  stats: z.record(z.string(), z.unknown()).optional(),
  season: z.object({ id: z.string(), pts: z.number() }).optional(),
  past: z.array(z.object({ id: z.string(), pts: z.number() })).optional(),
});

socialRouter.put('/profile', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const body = syncSchema.parse(req.body || {});
    const now = Date.now();
    const prevProf = q('SELECT level, harvest, upd FROM profiles WHERE user=?').get(me) as
      | { level: number; harvest: number; upd: number }
      | undefined;

    const look = cleanLook({ ...body.look, level: body.level });
    const stats = cleanStats(body.stats);

    // Server-side sanity bounds on progression jump per sync interval
    if (prevProf) {
      const dtMin = Math.max(1, (now - prevProf.upd) / 60e3);
      const maxLevel = Math.min(999, prevProf.level + Math.max(5, Math.ceil(dtMin * 2)));
      const maxHarvest = prevProf.harvest + Math.max(300, Math.ceil(dtMin * 120));
      look.level = Math.max(prevProf.level, Math.min(look.level, maxLevel));
      stats.harvest = Math.max(prevProf.harvest, Math.min(stats.harvest, maxHarvest));
    }

    q(
      'INSERT INTO profiles(user,look,stats,level,harvest,upd) VALUES(?,?,?,?,?,?) ON CONFLICT(user) DO UPDATE SET look=excluded.look, stats=excluded.stats, level=excluded.level, harvest=excluded.harvest, upd=excluded.upd',
    ).run(me, JSON.stringify(look), JSON.stringify(stats), look.level, stats.harvest, now);

    const cur = seasonAt(now);
    const setPts = (season: { n: number }, claimed: number) => {
      const old = q('SELECT pts, upd FROM season_pts WHERE season=? AND user=?').get(season.n, me) as
        | { pts: number; upd: number }
        | undefined;
      const base = old ? old.pts : 0;
      const dt = old ? Math.max(0, (now - old.upd) / 1000) : 0;
      const allowed = base + Math.max(200, Math.floor(dt * 8));
      const nextPts = Math.max(base, Math.min(num(claimed, 0, 1e7), allowed));
      if (!old) q('INSERT INTO season_pts(season,user,pts,upd) VALUES(?,?,?,?)').run(season.n, me, nextPts, now);
      else if (nextPts > base) q('UPDATE season_pts SET pts=?, upd=? WHERE season=? AND user=?').run(nextPts, now, season.n, me);
    };

    if (body.season && body.season.id === cur.id) setPts(cur, body.season.pts);
    const prev = seasonAt(cur.start - 1);
    if (now < cur.start + GRACE && Array.isArray(body.past)) {
      for (const p of body.past.slice(0, 3)) {
        if (p && p.id === prev.id) setPts(prev, p.pts);
      }
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

socialRouter.get('/player/:id', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const id = parseUserId(req.params.id);
    const p = profileOf(id);
    if (!p) fail(404, 'ไม่พบผู้เล่นคนนี้');
    if (id !== me && isBlocked(me, id)) fail(404, 'ไม่พบผู้เล่นคนนี้');
    let state = 'none';
    let since = 0;
    if (id === me) state = 'me';
    else if (friendRow(me, id)) {
      state = 'friend';
      since = friendRow(me, id)!.since;
    } else if (q('SELECT 1 FROM friend_req WHERE from_u=? AND to_u=?').get(me, id)) state = 'sent';
    else if (q('SELECT 1 FROM friend_req WHERE from_u=? AND to_u=?').get(id, me)) state = 'incoming';
    res.json({ ...p, state, since });
  } catch (err) {
    next(err);
  }
});

socialRouter.get('/players', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const t = cleanText(req.query.q, 20).toLowerCase();
    const rows = q(
      `SELECT p.user FROM profiles p JOIN users u ON u.id=p.user WHERE p.user<>? AND ${
        t ? "(u.name_lc LIKE ? ESCAPE '\\' OR lower(json_extract(p.look,'$.name')) LIKE ? ESCAPE '\\')" : '1=1'
      }
      AND p.user NOT IN (SELECT b FROM friends WHERE a=? UNION SELECT a FROM friends WHERE b=?)
      AND p.user NOT IN (SELECT target FROM blocks WHERE by_u=? UNION SELECT by_u FROM blocks WHERE target=?)${
        t ? '' : ' AND p.user NOT IN (SELECT to_u FROM friend_req WHERE from_u=? UNION SELECT from_u FROM friend_req WHERE to_u=?)'
      }
      ORDER BY ${
        t ? 'p.level DESC' : 'ABS(p.level - (SELECT level FROM profiles WHERE user=?)) ASC, u.seen DESC'
      } LIMIT ${t ? 12 : 6}`,
    ).all(
      ...(t ? [me, '%' + t.replace(/[\\%_]/g, '\\$&') + '%', '%' + t.replace(/[\\%_]/g, '\\$&') + '%'] : [me]),
      me,
      me,
      me,
      me,
      ...(t ? [] : [me, me, me]),
    ) as { user: number }[];
    res.json({ players: rows.map((r) => pubProfile(r.user)).filter(Boolean) });
  } catch (err) {
    next(err);
  }
});

socialRouter.get('/friends', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const ids = q('SELECT CASE WHEN a=? THEN b ELSE a END AS id, since FROM friends WHERE a=? OR b=?').all(
      me,
      me,
      me,
    ) as { id: number; since: number }[];
    const friends = ids.map((r) => ({ ...pubProfile(r.id), since: r.since })).filter((p: any) => p.id);
    const incoming = (q('SELECT from_u AS id FROM friend_req WHERE to_u=? ORDER BY t DESC LIMIT 50').all(me) as { id: number }[])
      .map((r) => pubProfile(r.id))
      .filter(Boolean);
    const outgoing = (q('SELECT to_u AS id FROM friend_req WHERE from_u=? ORDER BY t DESC LIMIT 50').all(me) as { id: number }[])
      .map((r) => pubProfile(r.id))
      .filter(Boolean);
    res.json({ friends, incoming, outgoing });
  } catch (err) {
    next(err);
  }
});

socialRouter.post('/friends/request', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const id = parseUserId(req.body?.id);
    if (id === me) fail(400, 'เพิ่มตัวเองเป็นเพื่อนไม่ได้');
    mustExist(id);
    if (isBlocked(me, id)) fail(403, 'ส่งคำขอให้คนนี้ไม่ได้');
    if (friendRow(me, id)) return res.json({ ok: true });
    limit('freq:' + me, 30, 3600e3);
    if (q('SELECT 1 FROM friend_req WHERE from_u=? AND to_u=?').get(id, me)) {
      return res.json(friendAccept(me, id));
    }
    if ((q('SELECT COUNT(*) AS n FROM friends WHERE a=? OR b=?').get(me, me) as { n: number }).n >= 200) {
      fail(400, 'มีเพื่อนครบ 200 คนแล้ว');
    }
    if ((q('SELECT COUNT(*) AS n FROM friend_req WHERE from_u=?').get(me) as { n: number }).n >= 50) {
      fail(400, 'มีคำขอที่รอตอบรับมากเกินไป');
    }
    q('INSERT OR IGNORE INTO friend_req(from_u,to_u,t) VALUES(?,?,?)').run(me, id, Date.now());
    sendToUser(id, 'friend:request', { from: pubProfile(me) });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

socialRouter.post('/friends/accept', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const id = parseUserId(req.body?.id);
    res.json(friendAccept(me, id));
  } catch (err) {
    next(err);
  }
});

socialRouter.post('/friends/remove', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const id = parseUserId(req.body?.id);
    tx(() => dropFriend(me, id));
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

socialRouter.post('/block', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const id = parseUserId(req.body?.id);
    if (id === me) fail(400, 'บล็อกตัวเองไม่ได้');
    mustExist(id);
    tx(() => {
      dropFriend(me, id);
      q('INSERT OR IGNORE INTO blocks(by_u,target) VALUES(?,?)').run(me, id);
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

socialRouter.get('/chats', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const lobbyLast = q("SELECT text FROM messages WHERE room='lobby' ORDER BY id DESC LIMIT 1").get() as
      | { text: string }
      | undefined;
    const dbOnline = (q('SELECT COUNT(*) AS n FROM users WHERE seen>?').get(Date.now() - ONLINE_MS) as { n: number }).n;
    const online = Math.max(dbOnline, onlineUserCount());
    const rooms = q("SELECT DISTINCT room FROM messages WHERE room LIKE 'dm:%' AND (room LIKE ? OR room LIKE ?)").all(
      'dm:' + me + ':%',
      'dm:%:' + me,
    ) as { room: string }[];
    const rows: any[] = [];
    for (const { room } of rooms) {
      const [a, b] = room.slice(3).split(':').map(Number);
      const other = a === me ? b : a;
      if (isBlocked(me, other)) continue;
      const p = pubProfile(other);
      if (!p) continue;
      const last = q('SELECT text, t FROM messages WHERE room=? ORDER BY id DESC LIMIT 1').get(room) as {
        text: string;
        t: number;
      };
      const read = ((q('SELECT last FROM chat_read WHERE user=? AND room=?').get(me, room) as { last: number } | undefined) || {
        last: 0,
      }).last;
      const unread = (
        q('SELECT COUNT(*) AS n FROM messages WHERE room=? AND sender<>? AND id>?').get(room, me, read) as { n: number }
      ).n;
      rows.push({ ...p, last: last.text, at: last.t, unread });
    }
    rows.sort((x, y) => y.at - x.at);
    res.json({ lobby: { last: lobbyLast ? lobbyLast.text : '', online }, rows: rows.slice(0, 50) });
  } catch (err) {
    next(err);
  }
});

socialRouter.get('/chat/:room', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const roomParam = req.params.room;
    const isGuildRoom = /^g\d+$/.test(roomParam);
    if (roomParam !== 'lobby' && !isGuildRoom && !/^\d+$/.test(roomParam)) fail(404, 'ไม่พบห้องแชท');
    const key = roomKeyOf(me, roomParam);
    const groupRoom = roomParam === 'lobby' || isGuildRoom;
    const after = num(req.query.after, 0, 2 ** 40);
    let rows = (
      q('SELECT id, sender, text, t FROM messages WHERE room=? AND id>? ORDER BY id DESC LIMIT 60').all(key, after) as {
        id: number;
        sender: number;
        text: string;
        t: number;
      }[]
    ).reverse();
    if (groupRoom) rows = rows.filter((m) => m.sender === me || !isBlocked(me, m.sender));
    const last = rows.length ? rows[rows.length - 1].id : after;
    if (!groupRoom && last > after) {
      q('INSERT INTO chat_read(user,room,last) VALUES(?,?,?) ON CONFLICT(user,room) DO UPDATE SET last=MAX(last, excluded.last)').run(
        me,
        key,
        last,
      );
    }
    const looks = new Map<number, any>();
    const lookOf = (id: number) => {
      if (!looks.has(id)) looks.set(id, (profileOf(id) || {}).look || null);
      return looks.get(id);
    };
    res.json({
      rows: rows.map((m) => ({
        id: m.id,
        from: m.sender === me ? 'me' : String(m.sender),
        t: m.t,
        x: m.text,
        ...(groupRoom && m.sender !== me ? { look: lookOf(m.sender) } : {}),
      })),
      last,
    });
  } catch (err) {
    next(err);
  }
});

socialRouter.post('/chat/:room', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const roomParam = req.params.room;
    const isGuildRoom = /^g\d+$/.test(roomParam);
    if (roomParam !== 'lobby' && !isGuildRoom && !/^\d+$/.test(roomParam)) fail(404, 'ไม่พบห้องแชท');
    const key = roomKeyOf(me, roomParam);
    const t = cleanText(req.body?.text, 120);
    if (!t) fail(400, 'ข้อความว่างเปล่า');
    limit('chat:' + me, 25, 60e3);
    const now = Date.now();
    const info = q('INSERT INTO messages(room,sender,text,t) VALUES(?,?,?,?)').run(key, me, t, now);
    const msgId = Number(info.lastInsertRowid);

    if (key === 'lobby' || isGuildRoom) {
      q('DELETE FROM messages WHERE room=? AND id<=(SELECT id FROM messages WHERE room=? ORDER BY id DESC LIMIT 1 OFFSET 400)').run(
        key,
        key,
      );
      const myLook = (profileOf(me) || {}).look || null;
      broadcastRoom(key, 'chat:message', {
        room: roomParam,
        msg: { id: msgId, from: String(me), t: now, x: t, look: myLook },
      });
    } else {
      q('DELETE FROM messages WHERE room=? AND id<=(SELECT id FROM messages WHERE room=? ORDER BY id DESC LIMIT 1 OFFSET 300)').run(
        key,
        key,
      );
      const otherId = parseUserId(roomParam);
      const msgPayload = { id: msgId, from: String(me), t: now, x: t };
      sendToUser(otherId, 'chat:message', { room: String(me), msg: msgPayload });
      sendToUser(me, 'chat:message', { room: String(otherId), msg: { ...msgPayload, from: 'me' } });
    }
    res.json({ ok: true, id: msgId, t });
  } catch (err) {
    next(err);
  }
});

const BOARD_SQL: Record<string, string> = {
  level: 'SELECT user, level*1000000 + MIN(999, harvest/1000) AS score, upd FROM profiles',
  harvest: 'SELECT user, harvest AS score, upd FROM profiles',
};

socialRouter.get('/board', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const kind = String(req.query.kind || 'season');
    const now = Date.now();
    const cur = seasonAt(now);
    const season = kind === 'season';
    const base = season
      ? 'SELECT user, pts AS score, upd FROM season_pts WHERE season=? AND pts>0'
      : BOARD_SQL[kind] || fail(400, 'ไม่รู้จักอันดับนี้');
    const args = season ? [cur.n] : [];
    const rows = q(base + ' ORDER BY score DESC, upd ASC LIMIT 50').all(...args) as {
      user: number;
      score: number;
      upd: number;
    }[];
    const prev = new Map(
      (q('SELECT user, rank FROM rank_prev WHERE kind=?').all(kind) as { user: number; rank: number }[]).map((r) => [
        r.user,
        r.rank,
      ]),
    );
    const rankOf = (score: number, upd: number) =>
      1 +
      (
        q('SELECT COUNT(*) AS n FROM (' + base + ') WHERE score>? OR (score=? AND upd<?)').get(
          ...args,
          score,
          score,
          upd,
        ) as { n: number }
      ).n;

    let out = rows
      .map((r, i) => ({
        id: String(r.user),
        look: (profileOf(r.user) || {}).look,
        score: r.score,
        rank: i + 1,
        move: prev.has(r.user) ? prev.get(r.user)! - (i + 1) : 0,
        me: r.user === me || undefined,
      }))
      .filter((r) => r.look);

    let mine: any = out.find((r) => r.me);
    if (!mine) {
      const my = season
        ? (q('SELECT pts AS score, upd FROM season_pts WHERE season=? AND user=?').get(cur.n, me) as
            | { score: number; upd: number }
            | undefined)
        : (q(BOARD_SQL[kind].replace('SELECT user,', 'SELECT') + ' WHERE user=?').get(me) as
            | { score: number; upd: number }
            | undefined);
      if (my) {
        const rk = rankOf(my.score, my.upd);
        mine = {
          id: String(me),
          look: (profileOf(me) || {}).look,
          score: my.score,
          rank: rk,
          move: prev.has(me) ? prev.get(me)! - rk : 0,
          me: true,
        };
      }
    }

    const key = 'snap:' + kind;
    const at = Number(((q('SELECT v FROM meta WHERE k=?').get(key) as { v: string } | undefined) || { v: '0' }).v);
    if (now - at > DAY) {
      tx(() => {
        q('DELETE FROM rank_prev WHERE kind=?').run(kind);
        const ins = q('INSERT INTO rank_prev(kind,user,rank) VALUES(?,?,?)');
        (q(base + ' ORDER BY score DESC, upd ASC LIMIT 200').all(...args) as { user: number }[]).forEach((r, i) =>
          ins.run(kind, r.user, i + 1),
        );
        q('INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(key, String(now));
      });
    }
    res.json({ kind, season: cur, rows: out, me: mine || null });
  } catch (err) {
    next(err);
  }
});

socialRouter.get('/prizes', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    res.json({ prizes: listUnclaimedPrizes(me) });
  } catch (err) {
    next(err);
  }
});

socialRouter.post('/prizes/claim', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const season = String(req.body?.season || '');
    if (!/^S\d{1,6}$/.test(season)) fail(400, 'ไม่พบรางวัล');
    const prize = listUnclaimedPrizes(me).find((p) => p.season === season);
    if (!prize) fail(409, 'ไม่มีรางวัลให้รับ หรือรับไปแล้ว');
    q('INSERT INTO prize_claims(season,user) VALUES(?,?)').run(Number(season.slice(1)), me);
    // Authoritative server-calculated reward returned to client
    res.json({ ok: true, reward: prize });
  } catch (err) {
    next(err);
  }
});
