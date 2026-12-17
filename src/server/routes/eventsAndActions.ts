import { Router } from 'express';
import { z } from 'zod';
import { q, tx } from '../db.js';
import { type AuthedUser, HttpError, limit, num, requireAuth, safeJson } from '../auth.js';
import { DAY } from '../config/gameCatalog.js';

type AuthedReq = Express.Request & { user?: AuthedUser };

export const eventsRouter = Router();

interface LiveEventDef {
  id: string;
  name: string;
  description: string;
  seasonTheme: 'summer' | 'rainy' | 'winter';
  seasonLabel: string;
  coinMult: number;
  xpMult: number;
  mutationBonus: number;
}

const LIVE_ROTATION: LiveEventDef[] = [
  {
    id: 'golden_harvest',
    name: 'เทศกาลเก็บเกี่ยวทองคำ',
    description: 'ผลผลิตและออเดอร์ได้เหรียญเพิ่ม +20% และค่าประสบการณ์ +25%',
    seasonTheme: 'summer',
    seasonLabel: 'ฤดูร้อนสดใส',
    coinMult: 1.2,
    xpMult: 1.25,
    mutationBonus: 0.04,
  },
  {
    id: 'monsoon_bloom',
    name: 'เทศกาลสายฝนชุ่มฉ่ำ',
    description: 'ฝนตกชุก ผักกลายพันธุ์ง่ายขึ้น +10% และ EXP เพิ่ม +20%',
    seasonTheme: 'rainy',
    seasonLabel: 'ฤดูฝนฉ่ำใจ',
    coinMult: 1.1,
    xpMult: 1.2,
    mutationBonus: 0.1,
  },
  {
    id: 'frost_market',
    name: 'เทศกาลตลาดลมหนาว',
    description: 'ออเดอร์ฤดูหนาวและการแปรรูปสินค้าให้โบนัสเหรียญ +25%',
    seasonTheme: 'winter',
    seasonLabel: 'ฤดูหนาวแสนสุข',
    coinMult: 1.25,
    xpMult: 1.15,
    mutationBonus: 0.06,
  },
];

export function currentLiveOpsEvent(now = Date.now()): LiveEventDef & { endsAt: number } {
  // Check DB custom override first
  const dbEvent = q('SELECT id, name, description, season_theme, xp_mult, coin_mult, active_until FROM liveops_events WHERE active_until>? ORDER BY active_until DESC LIMIT 1').get(
    now,
  ) as
    | {
        id: string;
        name: string;
        description: string;
        season_theme: string;
        xp_mult: number;
        coin_mult: number;
        active_until: number;
      }
    | undefined;
  if (dbEvent) {
    const theme = dbEvent.season_theme === 'rainy' || dbEvent.season_theme === 'winter' ? dbEvent.season_theme : 'summer';
    return {
      id: dbEvent.id,
      name: dbEvent.name,
      description: dbEvent.description,
      seasonTheme: theme,
      seasonLabel: theme === 'rainy' ? 'ฤดูฝนฉ่ำใจ' : theme === 'winter' ? 'ฤดูหนาวแสนสุข' : 'ฤดูร้อนสดใส',
      coinMult: dbEvent.coin_mult,
      xpMult: dbEvent.xp_mult,
      mutationBonus: theme === 'rainy' ? 0.1 : 0.05,
      endsAt: dbEvent.active_until,
    };
  }

  const envId = process.env.LIVEOPS_EVENT?.trim();
  if (envId) {
    const match = LIVE_ROTATION.find((e) => e.id === envId);
    if (match) return { ...match, endsAt: now + 3 * DAY };
  }

  const periodMs = 3 * DAY;
  const idx = Math.floor(now / periodMs) % LIVE_ROTATION.length;
  const endsAt = (Math.floor(now / periodMs) + 1) * periodMs;
  return { ...LIVE_ROTATION[idx], endsAt };
}

eventsRouter.get('/events/current', (_req, res) => {
  res.json({ event: currentLiveOpsEvent() });
});

/* ---------- Server-Authoritative Economy Action Ledger ---------- */
const actionSchema = z.object({
  kind: z.enum(['craft', 'cargo_rush', 'pest_hit', 'pet_bond']),
  detail: z.string().min(1).max(60),
  coinsDelta: z.number().int().min(0).max(50000).optional(),
  xpDelta: z.number().int().min(0).max(10000).optional(),
});

eventsRouter.post('/farm/action', requireAuth as any, (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const body = actionSchema.parse(req.body || {});
    const now = Date.now();
    limit(`action:${me}:${body.kind}`, body.kind === 'pest_hit' ? 12 : 45, 60e3);

    const live = currentLiveOpsEvent(now);
    const coins = Math.round(num(body.coinsDelta, 0, 50000) * live.coinMult);
    const xp = Math.round(num(body.xpDelta, 0, 10000) * live.xpMult);

    const stats = tx(() => {
      q(
        `INSERT INTO economy_ledgers(user,verified_coins,cargo_done,craft_done,pest_hits,last_action_at)
         VALUES(?,?,?,?,?,?)
         ON CONFLICT(user) DO UPDATE SET
           verified_coins=verified_coins+excluded.verified_coins,
           cargo_done=cargo_done+excluded.cargo_done,
           craft_done=craft_done+excluded.craft_done,
           pest_hits=pest_hits+excluded.pest_hits,
           last_action_at=excluded.last_action_at`,
      ).run(
        me,
        coins,
        body.kind === 'cargo_rush' ? 1 : 0,
        body.kind === 'craft' ? 1 : 0,
        body.kind === 'pest_hit' ? 1 : 0,
        now,
      );

      q('INSERT INTO farm_actions(user,kind,detail,coins_delta,created_at) VALUES(?,?,?,?,?)').run(
        me,
        body.kind,
        body.detail,
        coins,
        now,
      );

      // Keep recent audit log bounded
      q(
        'DELETE FROM farm_actions WHERE user=? AND id<=(SELECT id FROM farm_actions WHERE user=? ORDER BY id DESC LIMIT 1 OFFSET 100)',
      ).run(me, me);

      return q('SELECT verified_coins, cargo_done, craft_done, pest_hits FROM economy_ledgers WHERE user=?').get(me);
    });

    res.json({ ok: true, grantedCoins: coins, grantedXp: xp, ledger: stats });
  } catch (err) {
    next(err);
  }
});

/* ---------- Full Farm Backup Export / Import ---------- */
eventsRouter.get('/backup/export', requireAuth as any, (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const row = q('SELECT data, version, saved_at FROM saves WHERE user=?').get(me) as
      | { data: string; version: number; saved_at: number }
      | undefined;
    if (!row) throw new HttpError(404, 'ยังไม่มีข้อมูลฟาร์มที่บันทึกไว้บนเซิร์ฟเวอร์');
    res.json({
      exportedAt: Date.now(),
      version: row.version,
      savedAt: row.saved_at,
      farm: safeJson(row.data, null),
    });
  } catch (err) {
    next(err);
  }
});

const importSchema = z.object({
  farm: z.record(z.string(), z.unknown()),
});

eventsRouter.post('/backup/import', requireAuth as any, (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const { farm } = importSchema.parse(req.body || {});
    if (farm.v !== 1 || !Array.isArray(farm.plots)) {
      throw new HttpError(400, 'ไฟล์สำรองฟาร์มไม่ถูกต้อง');
    }
    const raw = JSON.stringify({ ...farm, savedAt: Date.now() });
    if (raw.length > 950e3) throw new HttpError(413, 'ไฟล์สำรองฟาร์มใหญ่เกินไป');
    limit('backup-import:' + me, 10, 3600e3);

    const now = Date.now();
    const version = tx(() => {
      const ex = q('SELECT version FROM saves WHERE user=?').get(me) as { version: number } | undefined;
      const nextVer = ex ? ex.version + 1 : 1;
      q(
        'INSERT INTO saves(user,data,version,saved_at) VALUES(?,?,?,?) ON CONFLICT(user) DO UPDATE SET data=excluded.data, version=excluded.version, saved_at=excluded.saved_at',
      ).run(me, raw, nextVer, now);
      return nextVer;
    });

    res.json({ ok: true, version });
  } catch (err) {
    next(err);
  }
});
