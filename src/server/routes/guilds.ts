import { Router } from 'express';
import { z } from 'zod';
import { q, tx } from '../db.js';
import { type AuthedUser, cleanText, HttpError, limit, num, requireAuth } from '../auth.js';
import { broadcastRoom } from '../realtime.js';
import { pubProfile } from './social.js';

type AuthedReq = Express.Request & { user?: AuthedUser };

export const guildsRouter = Router();
guildsRouter.use(requireAuth as any);

const MAX_GUILD_MEMBERS = 30;
const guildXpNeed = (lv: number) => 100 * lv * lv;
const guildBuffPct = (lv: number) => Math.min(25, 5 + (lv - 1) * 3);

function loadGuildDetail(guildId: number) {
  const g = q('SELECT id, name, tag, icon, owner, level, xp, created_at FROM guilds WHERE id=?').get(guildId) as
    | { id: number; name: string; tag: string; icon: number; owner: number; level: number; xp: number; created_at: number }
    | undefined;
  if (!g) return null;

  const memberRows = q(
    'SELECT m.user, m.role, m.joined_at, COALESCE(c.amount, 0) AS contrib FROM guild_members m LEFT JOIN guild_contrib c ON c.guild_id=m.guild_id AND c.user=m.user WHERE m.guild_id=? ORDER BY contrib DESC, m.joined_at ASC',
  ).all(guildId) as { user: number; role: string; joined_at: number; contrib: number }[];

  return {
    id: g.id,
    name: g.name,
    tag: g.tag,
    icon: g.icon,
    ownerId: String(g.owner),
    level: g.level,
    xp: g.xp,
    nextXp: guildXpNeed(g.level),
    buffPct: guildBuffPct(g.level),
    memberCount: memberRows.length,
    maxMembers: MAX_GUILD_MEMBERS,
    members: memberRows
      .map((m) => ({
        userId: String(m.user),
        role: m.role,
        contrib: m.contrib,
        profile: pubProfile(m.user),
      }))
      .filter((m) => m.profile),
  };
}

guildsRouter.get('/guilds', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const myMem = q('SELECT guild_id, role FROM guild_members WHERE user=?').get(me) as
      | { guild_id: number; role: string }
      | undefined;

    const myGuild = myMem ? loadGuildDetail(myMem.guild_id) : null;

    const topRows = q(
      'SELECT g.id, g.name, g.tag, g.icon, g.level, g.xp, (SELECT COUNT(*) FROM guild_members m WHERE m.guild_id=g.id) AS members FROM guilds g ORDER BY g.level DESC, g.xp DESC, members DESC LIMIT 30',
    ).all() as {
      id: number;
      name: string;
      tag: string;
      icon: number;
      level: number;
      xp: number;
      members: number;
    }[];

    res.json({
      myGuild,
      myRole: myMem?.role || null,
      guilds: topRows.map((g) => ({
        id: g.id,
        name: g.name,
        tag: g.tag,
        icon: g.icon,
        level: g.level,
        xp: g.xp,
        nextXp: guildXpNeed(g.level),
        buffPct: guildBuffPct(g.level),
        memberCount: g.members,
        maxMembers: MAX_GUILD_MEMBERS,
        isMine: myMem?.guild_id === g.id,
      })),
    });
  } catch (err) {
    next(err);
  }
});

const createSchema = z.object({
  name: z.string().min(2).max(24),
  tag: z.string().min(2).max(5),
  icon: z.number().int().min(0).max(49).optional(),
});

guildsRouter.post('/guilds', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const parsed = createSchema.parse(req.body || {});
    const name = cleanText(parsed.name, 22);
    const tag = cleanText(parsed.tag, 5).toUpperCase();
    const icon = num(parsed.icon, 0, 49);
    if (name.length < 2) throw new HttpError(400, 'ชื่อสมาคมต้องยาวอย่างน้อย 2 ตัวอักษร');
    if (tag.length < 2) throw new HttpError(400, 'ตัวย่อสมาคมต้องยาว 2-5 ตัว');
    limit('guild-create:' + me, 5, 3600e3);

    const guildId = tx(() => {
      const existingMem = q('SELECT guild_id FROM guild_members WHERE user=?').get(me);
      if (existingMem) throw new HttpError(409, 'คุณอยู่ในสมาคมอื่นแล้ว กรุณาออกก่อนสร้างใหม่');
      const nameLc = name.toLowerCase();
      if (q('SELECT 1 FROM guilds WHERE name_lc=?').get(nameLc)) {
        throw new HttpError(409, 'มีชื่อสมาคมนี้แล้ว');
      }
      const now = Date.now();
      const info = q('INSERT INTO guilds(name,name_lc,tag,icon,owner,level,xp,created_at) VALUES(?,?,?,?,?,1,0,?)').run(
        name,
        nameLc,
        tag,
        icon,
        me,
        now,
      );
      const id = Number(info.lastInsertRowid);
      q('INSERT INTO guild_members(guild_id,user,role,joined_at) VALUES(?,?,?,?)').run(id, me, 'leader', now);
      return id;
    });

    res.json({ ok: true, guild: loadGuildDetail(guildId) });
  } catch (err) {
    next(err);
  }
});

guildsRouter.post('/guilds/:id/join', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const guildId = num(req.params.id, 1, 1e9);
    limit('guild-join:' + me, 15, 600e3);

    tx(() => {
      if (q('SELECT 1 FROM guild_members WHERE user=?').get(me)) {
        throw new HttpError(409, 'คุณมีสมาคมอยู่แล้ว กรุณาออกก่อนเข้าร่วมสมาคมใหม่');
      }
      const g = q('SELECT id FROM guilds WHERE id=?').get(guildId);
      if (!g) throw new HttpError(404, 'ไม่พบสมาคมนี้');
      const cnt = (q('SELECT COUNT(*) AS n FROM guild_members WHERE guild_id=?').get(guildId) as { n: number }).n;
      if (cnt >= MAX_GUILD_MEMBERS) throw new HttpError(400, 'สมาคมเต็มแล้ว (สูงสุด 30 คน)');
      q('INSERT INTO guild_members(guild_id,user,role,joined_at) VALUES(?,?,?,?)').run(guildId, me, 'member', Date.now());
    });

    const guild = loadGuildDetail(guildId);
    broadcastRoom(`guild:${guildId}`, 'guild:update', { guildId, level: guild?.level, memberCount: guild?.memberCount });
    res.json({ ok: true, guild });
  } catch (err) {
    next(err);
  }
});

guildsRouter.post('/guilds/leave', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const leftGuildId = tx(() => {
      const mem = q('SELECT guild_id, role FROM guild_members WHERE user=?').get(me) as
        | { guild_id: number; role: string }
        | undefined;
      if (!mem) throw new HttpError(404, 'คุณยังไม่ได้สังกัดสมาคม');
      q('DELETE FROM guild_members WHERE user=?').run(me);
      const remaining = q('SELECT user FROM guild_members WHERE guild_id=? ORDER BY joined_at ASC LIMIT 1').get(
        mem.guild_id,
      ) as { user: number } | undefined;
      if (!remaining) {
        q('DELETE FROM guilds WHERE id=?').run(mem.guild_id);
      } else if (mem.role === 'leader') {
        q("UPDATE guild_members SET role='leader' WHERE guild_id=? AND user=?").run(mem.guild_id, remaining.user);
        q('UPDATE guilds SET owner=? WHERE id=?').run(remaining.user, mem.guild_id);
      }
      return mem.guild_id;
    });

    broadcastRoom(`guild:${leftGuildId}`, 'guild:update', { guildId: leftGuildId });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

const donateSchema = z.object({
  amount: z.number().int().min(1).max(50),
});

guildsRouter.post('/guilds/donate', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const { amount } = donateSchema.parse(req.body || {});
    limit('guild-donate:' + me, 30, 60e3);

    const out = tx(() => {
      const mem = q('SELECT guild_id FROM guild_members WHERE user=?').get(me) as { guild_id: number } | undefined;
      if (!mem) throw new HttpError(400, 'กรุณาเข้าร่วมสมาคมก่อนร่วมพัฒนาสมาคม');
      const g = q('SELECT level, xp FROM guilds WHERE id=?').get(mem.guild_id) as { level: number; xp: number };

      const gainedXp = amount * 5;
      let level = g.level;
      let xp = g.xp + gainedXp;
      while (xp >= guildXpNeed(level) && level < 20) {
        xp -= guildXpNeed(level);
        level++;
      }
      const now = Date.now();
      q('UPDATE guilds SET level=?, xp=? WHERE id=?').run(level, xp, mem.guild_id);
      q(
        'INSERT INTO guild_contrib(guild_id,user,amount,upd) VALUES(?,?,?,?) ON CONFLICT(guild_id,user) DO UPDATE SET amount=amount+excluded.amount, upd=excluded.upd',
      ).run(mem.guild_id, me, amount, now);

      return { guildId: mem.guild_id, level, xp, gainedXp, leveledUp: level > g.level };
    });

    const guild = loadGuildDetail(out.guildId);
    broadcastRoom(`guild:${out.guildId}`, 'guild:update', {
      guildId: out.guildId,
      level: out.level,
      leveledUp: out.leveledUp,
    });
    res.json({ ok: true, guild, seasonPtsEarned: amount * 3, leveledUp: out.leveledUp });
  } catch (err) {
    next(err);
  }
});
