import { Router } from 'express';
import { z } from 'zod';
import { q, tx } from '../db.js';
import { type AuthedUser, HttpError, limit, requireAuth } from '../auth.js';
import { COOP_REWARD_COINS, COOP_REWARD_FERT, COOP_WEEKLY_TARGET, seasonAt } from '../config/gameCatalog.js';
import { broadcastAll } from '../realtime.js';
import { pubProfile } from './social.js';

type AuthedReq = Express.Request & { user?: AuthedUser };

export const coopRouter = Router();
coopRouter.use(requireAuth as any);

function getCoopSummary(me: number) {
  const cur = seasonAt(Date.now());
  const totalRow = q('SELECT COALESCE(SUM(amount), 0) AS total FROM coop_contributions WHERE season=?').get(cur.n) as {
    total: number;
  };
  const mineRow = q('SELECT amount, claimed FROM coop_contributions WHERE season=? AND user=?').get(cur.n, me) as
    | { amount: number; claimed: number }
    | undefined;
  const topRows = q(
    'SELECT user, amount FROM coop_contributions WHERE season=? AND amount>0 ORDER BY amount DESC, upd ASC LIMIT 10',
  ).all(cur.n) as { user: number; amount: number }[];

  return {
    season: cur,
    target: COOP_WEEKLY_TARGET,
    total: totalRow.total,
    myContribution: mineRow?.amount || 0,
    claimed: !!mineRow?.claimed,
    rewardCoins: COOP_REWARD_COINS,
    rewardFert: COOP_REWARD_FERT,
    topContributors: topRows
      .map((r) => ({ profile: pubProfile(r.user), amount: r.amount }))
      .filter((r) => r.profile),
  };
}

coopRouter.get('/coop', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    res.json(getCoopSummary(me));
  } catch (err) {
    next(err);
  }
});

const contribSchema = z.object({
  amount: z.number().int().min(1).max(50),
});

coopRouter.post('/coop/contribute', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const parsed = contribSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, 'จำนวนผลผลิตไม่ถูกต้อง (1-50 ชิ้น)');
    const amount = parsed.data.amount;
    limit('coop:' + me, 30, 60e3);

    const cur = seasonAt(Date.now());
    const now = Date.now();
    q(
      'INSERT INTO coop_contributions(season, user, amount, claimed, upd) VALUES(?,?,?,0,?) ON CONFLICT(season,user) DO UPDATE SET amount=amount+excluded.amount, upd=excluded.upd',
    ).run(cur.n, me, amount, now);

    const summary = getCoopSummary(me);
    broadcastAll('coop:progress', { total: summary.total, target: summary.target, season: cur.id });
    res.json({ ok: true, summary, seasonPtsEarned: amount * 4 });
  } catch (err) {
    next(err);
  }
});

coopRouter.post('/coop/claim', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const cur = seasonAt(Date.now());
    const reward = tx(() => {
      const totalRow = q('SELECT COALESCE(SUM(amount), 0) AS total FROM coop_contributions WHERE season=?').get(cur.n) as {
        total: number;
      };
      if (totalRow.total < COOP_WEEKLY_TARGET) {
        throw new HttpError(400, 'ภารกิจหมู่บ้านยังไม่ครบเป้าหมาย');
      }
      const mine = q('SELECT amount, claimed FROM coop_contributions WHERE season=? AND user=?').get(cur.n, me) as
        | { amount: number; claimed: number }
        | undefined;
      if (!mine || mine.amount < 1) {
        throw new HttpError(403, 'ต้องร่วมส่งผลผลิตอย่างน้อย 1 ชิ้นจึงจะรับรางวัลได้');
      }
      if (mine.claimed) {
        throw new HttpError(409, 'รับรางวัลภารกิจหมู่บ้านสัปดาห์นี้ไปแล้ว');
      }
      q('UPDATE coop_contributions SET claimed=1 WHERE season=? AND user=?').run(cur.n, me);
      return { coins: COOP_REWARD_COINS, fert: COOP_REWARD_FERT };
    });
    res.json({ ok: true, reward });
  } catch (err) {
    next(err);
  }
});
