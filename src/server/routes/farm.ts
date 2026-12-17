import { Router } from 'express';
import { q, tx } from '../db.js';
import { type AuthedUser, fail, limit, num, requireAuth, safeJson } from '../auth.js';
import { friendRow, isBlocked, mustExist, parseUserId, pubProfile } from './social.js';
import { sendToUser } from '../realtime.js';

type AuthedReq = Express.Request & { user?: AuthedUser };

const todayKey = () => {
  const d = new Date(Date.now() + 7 * 3600e3);
  return d.toISOString().slice(0, 10);
};

export const farmRouter = Router();
farmRouter.use(requireAuth as any);

farmRouter.get('/save', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const r = q('SELECT data, version, saved_at FROM saves WHERE user=?').get(me) as
      | { data: string; version: number; saved_at: number }
      | undefined;
    const bonuses = q('SELECT id, kind, payload FROM pending_farm_bonuses WHERE user=? AND consumed=0 ORDER BY id ASC').all(
      me,
    ) as { id: number; kind: string; payload: string }[];
    res.json({
      data: r ? safeJson(r.data, null) : null,
      version: r ? r.version : 0,
      savedAt: r ? r.saved_at : 0,
      bonuses: bonuses.map((b) => ({ id: b.id, kind: b.kind, payload: safeJson(b.payload, {}) })),
    });
  } catch (err) {
    next(err);
  }
});

farmRouter.put('/save', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      fail(400, 'ข้อมูลฟาร์มไม่ถูกต้อง');
    }
    const payloadData = body.data && typeof body.data === 'object' ? body.data : body;
    const expectedVersion = typeof body.expectedVersion === 'number' ? body.expectedVersion : null;

    if (typeof payloadData.savedAt !== 'number') {
      fail(400, 'ข้อมูลฟาร์มไม่ถูกต้อง');
    }
    limit('save:' + me, 140, 60e3);

    const raw = JSON.stringify(payloadData);
    if (raw.length > 950e3) fail(413, 'ข้อมูลฟาร์มใหญ่เกินไป');

    const result = tx(() => {
      const existing = q('SELECT data, version FROM saves WHERE user=?').get(me) as
        | { data: string; version: number }
        | undefined;
      if (existing && expectedVersion !== null && expectedVersion !== existing.version) {
        return { conflict: true as const, serverVersion: existing.version, serverData: safeJson(existing.data, null) };
      }

      // Progression sanity guard against egregious client-side tampering
      if (existing) {
        const prev = safeJson<any>(existing.data, null);
        if (prev && typeof prev.level === 'number' && typeof payloadData.level === 'number') {
          if (payloadData.level - prev.level > 25) {
            payloadData.level = prev.level + 25;
          }
        }
      }

      const nextVersion = existing ? existing.version + 1 : 1;
      const now = Date.now();
      q(
        'INSERT INTO saves(user,data,version,saved_at) VALUES(?,?,?,?) ON CONFLICT(user) DO UPDATE SET data=excluded.data, version=excluded.version, saved_at=excluded.saved_at',
      ).run(me, JSON.stringify(payloadData), nextVersion, now);
      return { conflict: false as const, version: nextVersion };
    });

    if (result.conflict) {
      return res.status(409).json({
        error: 'มีเซฟที่ใหม่กว่าบนเซิร์ฟเวอร์ กำลังซิงค์ข้อมูลล่าสุด',
        version: result.serverVersion,
        data: result.serverData,
      });
    }
    res.json({ ok: true, version: result.version });
  } catch (err) {
    next(err);
  }
});

farmRouter.post('/bonuses/ack', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map((n: unknown) => num(n, 1, 1e9)) : [];
    if (ids.length) {
      const marks = ids.map(() => '?').join(',');
      q(`UPDATE pending_farm_bonuses SET consumed=1 WHERE user=? AND id IN (${marks})`).run(me, ...ids);
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/* ---------- Visit Friend's Farm & Help Water ---------- */
farmRouter.get('/farm/visit/:id', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const targetId = parseUserId(req.params.id);
    mustExist(targetId);
    if (targetId !== me && isBlocked(me, targetId)) fail(403, 'ไม่สามารถเข้าชมฟาร์มนี้ได้');

    const profile = pubProfile(targetId);
    const saveRow = q('SELECT data, saved_at FROM saves WHERE user=?').get(targetId) as
      | { data: string; saved_at: number }
      | undefined;
    const data = saveRow ? safeJson<any>(saveRow.data, null) : null;
    const today = todayKey();
    const helpedRow = q('SELECT count FROM friend_helps WHERE from_u=? AND to_u=? AND day=?').get(
      me,
      targetId,
      today,
    ) as { count: number } | undefined;

    const plots = Array.isArray(data?.plots)
      ? data.plots.slice(0, 24).map((p: any) =>
          p
            ? {
                c: num(p.c, 0, 100),
                w: !!p.w,
                m: !!p.m,
                p: Number(p.p) || 0,
                t: Number(p.t) || 0,
                g: Number(p.g) || 10000,
              }
            : null,
        )
      : Array(6).fill(null);

    const pets = data?.pets && typeof data.pets === 'object' ? Object.keys(data.pets).map(Number).slice(0, 40) : [];
    const decor = data?.decor && typeof data.decor === 'object' ? Object.keys(data.decor).slice(0, 40) : [];
    const listings = q(
      "SELECT id, item_key, item_name, qty, price, created_at FROM market_listings WHERE seller=? AND status='open' ORDER BY id DESC LIMIT 12",
    ).all(targetId);

    res.json({
      profile,
      isFriend: targetId === me || !!friendRow(me, targetId),
      savedAt: saveRow?.saved_at || 0,
      farm: {
        house: num(data?.house, 0, 20),
        weather: data?.weather?.k || 'sunny',
        plots,
        pets,
        decor,
      },
      helpsToday: helpedRow?.count || 0,
      maxHelpsPerDay: 3,
      listings,
    });
  } catch (err) {
    next(err);
  }
});

farmRouter.post('/farm/visit/:id/help', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const targetId = parseUserId(req.params.id);
    if (targetId === me) fail(400, 'ช่วยรดน้ำฟาร์มตัวเองจากหน้านี้ไม่ได้');
    mustExist(targetId);
    if (isBlocked(me, targetId)) fail(403, 'ไม่สามารถช่วยเพื่อนคนนี้ได้');
    if (!friendRow(me, targetId)) fail(403, 'ต้องเป็นเพื่อนกันก่อนจึงช่วยรดน้ำได้');

    limit('help:' + me, 40, 60e3);
    const today = todayKey();
    const rewardCoins = 45;
    const rewardPts = 5;

    const out = tx(() => {
      const existing = q('SELECT count FROM friend_helps WHERE from_u=? AND to_u=? AND day=?').get(
        me,
        targetId,
        today,
      ) as { count: number } | undefined;
      const used = existing?.count || 0;
      if (used >= 3) fail(429, 'วันนี้ช่วยเพื่อนคนนี้ครบ 3 ครั้งแล้ว');

      const now = Date.now();
      q(
        'INSERT INTO friend_helps(from_u,to_u,day,count,upd) VALUES(?,?,?,?,?) ON CONFLICT(from_u,to_u,day) DO UPDATE SET count=count+1, upd=excluded.upd',
      ).run(me, targetId, today, 1, now);

      // Leave a pending watering/fertilizer bonus for the friend's next load/sync
      const helper = pubProfile(me);
      q('INSERT INTO pending_farm_bonuses(user,kind,payload,created_at) VALUES(?,?,?,?)').run(
        targetId,
        'friend_water',
        JSON.stringify({ fromId: String(me), fromName: helper?.look.name || 'เพื่อน', coins: 35, fert: 1 }),
        now,
      );

      // Also directly water unwatered plots in friend's saved snapshot if present
      const saveRow = q('SELECT data, version FROM saves WHERE user=?').get(targetId) as
        | { data: string; version: number }
        | undefined;
      let wateredCount = 0;
      if (saveRow) {
        const data = safeJson<any>(saveRow.data, null);
        if (data && Array.isArray(data.plots)) {
          for (const pl of data.plots) {
            if (pl && !pl.w) {
              pl.w = true;
              if (Math.random() < 0.25) pl.m = true; // Friend help gives 25% golden mutation chance!
              wateredCount++;
            }
          }
          if (wateredCount > 0) {
            data.savedAt = now;
            q('UPDATE saves SET data=?, version=version+1, saved_at=? WHERE user=?').run(
              JSON.stringify(data),
              now,
              targetId,
            );
          }
        }
      }

      return { used: used + 1, wateredCount, helperName: helper?.look.name || 'เพื่อน' };
    });

    sendToUser(targetId, 'friend:watered', {
      fromId: String(me),
      fromName: out.helperName,
      coins: 35,
      fert: 1,
      wateredCount: out.wateredCount,
    });

    res.json({
      ok: true,
      helpsToday: out.used,
      maxHelpsPerDay: 3,
      rewardCoins,
      rewardPts,
      wateredCount: out.wateredCount,
    });
  } catch (err) {
    next(err);
  }
});
