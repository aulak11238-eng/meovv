import { Router } from 'express';
import { z } from 'zod';
import { q, tx } from '../db.js';
import { type AuthedUser, cleanText, HttpError, limit, num, requireAuth, safeJson } from '../auth.js';
import { seasonAt } from '../config/gameCatalog.js';
import { broadcastAll, sendToUser } from '../realtime.js';
import { pubProfile } from './social.js';

type AuthedReq = Express.Request & { user?: AuthedUser };

export const contestRouter = Router();
contestRouter.use(requireAuth as any);

interface ContestSnapshot {
  house: number;
  weather: string;
  plotsCount: number;
  mutatedCount: number;
  petsCount: number;
  decorCount: number;
  level: number;
  tagline: string;
  sampleCrops: number[];
  samplePets: number[];
}

contestRouter.get('/contest', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const cur = seasonAt(Date.now());

    const rows = q(
      'SELECT user, snapshot, votes, score, upd FROM contest_entries WHERE season=? ORDER BY (votes * 10 + score) DESC, upd ASC LIMIT 40',
    ).all(cur.n) as { user: number; snapshot: string; votes: number; score: number; upd: number }[];

    const votedRows = q('SELECT target FROM contest_votes WHERE season=? AND voter=?').all(cur.n, me) as {
      target: number;
    }[];
    const votedSet = new Set(votedRows.map((r) => String(r.target)));

    const entries = rows
      .map((r, idx) => {
        const profile = pubProfile(r.user);
        if (!profile) return null;
        return {
          rank: idx + 1,
          userId: String(r.user),
          profile,
          snapshot: safeJson<ContestSnapshot>(r.snapshot, {
            house: 0,
            weather: 'sunny',
            plotsCount: 6,
            mutatedCount: 0,
            petsCount: 0,
            decorCount: 0,
            level: 1,
            tagline: '',
            sampleCrops: [],
            samplePets: [],
          }),
          votes: r.votes,
          score: r.score,
          totalPoints: r.votes * 10 + r.score,
          mine: r.user === me,
          voted: votedSet.has(String(r.user)),
        };
      })
      .filter(Boolean);

    res.json({
      season: cur,
      entries,
      myEntry: entries.find((e: any) => e.mine) || null,
      votesCast: votedRows.length,
    });
  } catch (err) {
    next(err);
  }
});

const enterSchema = z.object({
  tagline: z.string().max(60).optional(),
});

contestRouter.post('/contest/enter', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const body = enterSchema.parse(req.body || {});
    limit('contest-enter:' + me, 15, 60e3);
    const cur = seasonAt(Date.now());
    const now = Date.now();

    const saveRow = q('SELECT data FROM saves WHERE user=?').get(me) as { data: string } | undefined;
    const data = saveRow ? safeJson<any>(saveRow.data, null) : null;
    const prof = pubProfile(me);

    const plots: any[] = Array.isArray(data?.plots) ? data.plots : [];
    const petsObj = data?.pets && typeof data.pets === 'object' ? Object.keys(data.pets).map(Number) : [];
    const decorObj = data?.decor && typeof data.decor === 'object' ? Object.keys(data.decor) : [];
    const house = num(data?.house, 0, 10);
    const mutatedCount = plots.filter((p) => p && p.m).length;
    const sampleCrops = plots
      .filter((p) => p && Number.isInteger(p.c))
      .slice(0, 6)
      .map((p) => num(p.c, 0, 60));

    const snap: ContestSnapshot = {
      house,
      weather: typeof data?.weather?.k === 'string' ? data.weather.k : 'sunny',
      plotsCount: Math.max(6, plots.length),
      mutatedCount,
      petsCount: petsObj.length,
      decorCount: decorObj.length,
      level: prof?.level || num(data?.level, 1, 999),
      tagline: cleanText(body.tagline || 'ฟาร์มแสนสุขของฉัน', 50) || 'ฟาร์มแสนสุขของฉัน',
      sampleCrops,
      samplePets: petsObj.slice(0, 5),
    };

    const score =
      house * 12 +
      snap.decorCount * 5 +
      snap.petsCount * 4 +
      snap.mutatedCount * 8 +
      snap.plotsCount * 2 +
      Math.min(50, snap.level);

    q(
      'INSERT INTO contest_entries(season,user,snapshot,votes,score,upd) VALUES(?,?,?,0,?,?) ON CONFLICT(season,user) DO UPDATE SET snapshot=excluded.snapshot, score=excluded.score, upd=excluded.upd',
    ).run(cur.n, me, JSON.stringify(snap), score, now);

    broadcastAll('contest:update', { season: cur.id });
    res.json({ ok: true, score, snapshot: snap });
  } catch (err) {
    next(err);
  }
});

contestRouter.post('/contest/vote', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const targetId = num(req.body?.targetId, 1, 2 ** 31);
    if (targetId === me) throw new HttpError(400, 'โหวตให้ฟาร์มตัวเองไม่ได้');
    limit('contest-vote:' + me, 40, 60e3);

    const cur = seasonAt(Date.now());
    const now = Date.now();
    const rewardCoins = 30;
    const rewardPts = 8;

    const entry = tx(() => {
      const targetEntry = q('SELECT votes FROM contest_entries WHERE season=? AND user=?').get(cur.n, targetId) as
        | { votes: number }
        | undefined;
      if (!targetEntry) throw new HttpError(404, 'ไม่พบฟาร์มนี้ในประกวดสัปดาห์นี้');

      const already = q('SELECT 1 FROM contest_votes WHERE season=? AND voter=? AND target=?').get(cur.n, me, targetId);
      if (already) throw new HttpError(409, 'คุณโหวตให้ฟาร์มนี้แล้วในสัปดาห์นี้');

      q('INSERT INTO contest_votes(season,voter,target,upd) VALUES(?,?,?,?)').run(cur.n, me, targetId, now);
      q('UPDATE contest_entries SET votes=votes+1 WHERE season=? AND user=?').run(cur.n, targetId);
      q(
        'INSERT INTO economy_ledgers(user,verified_coins,last_action_at) VALUES(?,?,?) ON CONFLICT(user) DO UPDATE SET verified_coins=verified_coins+excluded.verified_coins, last_action_at=excluded.last_action_at',
      ).run(me, rewardCoins, now);
      q('INSERT INTO farm_actions(user,kind,detail,coins_delta,created_at) VALUES(?,?,?,?,?)').run(
        me,
        'contest_vote',
        `vote:${targetId}`,
        rewardCoins,
        now,
      );
      return targetEntry.votes + 1;
    });

    const voter = pubProfile(me);
    sendToUser(targetId, 'contest:voted', { fromName: voter?.look.name || 'เพื่อนบ้าน', votes: entry });
    broadcastAll('contest:update', { season: cur.id });
    res.json({ ok: true, votes: entry, rewardCoins, rewardPts });
  } catch (err) {
    next(err);
  }
});
