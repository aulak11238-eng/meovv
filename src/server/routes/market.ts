import { Router } from 'express';
import { z } from 'zod';
import { q, tx } from '../db.js';
import { type AuthedUser, HttpError, limit, num, requireAuth } from '../auth.js';
import { MARKET_CATALOG, MARKET_ITEM_MAP } from '../config/gameCatalog.js';
import { broadcastAll, sendToUser } from '../realtime.js';
import { isBlocked, pubProfile } from './social.js';

type AuthedReq = Express.Request & { user?: AuthedUser };

export const marketRouter = Router();
marketRouter.use(requireAuth as any);

marketRouter.get('/market', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const rows = q(
      "SELECT id, seller, item_key, item_name, qty, price, created_at FROM market_listings WHERE status='open' ORDER BY id DESC LIMIT 60",
    ).all() as {
      id: number;
      seller: number;
      item_key: string;
      item_name: string;
      qty: number;
      price: number;
      created_at: number;
    }[];

    const listings = rows
      .filter((r) => r.seller === me || !isBlocked(me, r.seller))
      .map((r) => ({
        id: r.id,
        sellerId: String(r.seller),
        seller: pubProfile(r.seller),
        itemKey: r.item_key,
        itemName: r.item_name,
        qty: r.qty,
        price: r.price,
        createdAt: r.created_at,
        mine: r.seller === me,
      }));

    res.json({ catalog: MARKET_CATALOG, listings });
  } catch (err) {
    next(err);
  }
});

const listSchema = z.object({
  itemKey: z.string().min(2).max(24),
  qty: z.number().int().min(1).max(20),
  price: z.number().int().min(1).max(50000),
});

marketRouter.post('/market/list', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const parsed = listSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, 'ข้อมูลรายการขายไม่ถูกต้อง');
    const { itemKey, qty, price } = parsed.data;

    const spec = MARKET_ITEM_MAP.get(itemKey);
    if (!spec) throw new HttpError(400, 'สินค้านี้ไม่อยู่ในรายการตลาดกลาง');
    const minTotal = spec.minPrice * qty;
    const maxTotal = spec.maxPrice * qty;
    if (price < minTotal || price > maxTotal) {
      throw new HttpError(400, `ราคาต้องอยู่ระหว่าง ${minTotal} - ${maxTotal} เหรียญ`);
    }

    limit('market-list:' + me, 20, 60e3);
    const openCount = (
      q("SELECT COUNT(*) AS n FROM market_listings WHERE seller=? AND status='open'").get(me) as { n: number }
    ).n;
    if (openCount >= 8) throw new HttpError(400, 'วางขายได้สูงสุด 8 รายการพร้อมกัน');

    const now = Date.now();
    const info = q(
      "INSERT INTO market_listings(seller, item_key, item_name, qty, price, status, created_at) VALUES(?,?,?,?,?,'open',?)",
    ).run(me, spec.key, spec.name, qty, price, now);

    const id = Number(info.lastInsertRowid);
    broadcastAll('market:update', { action: 'listed', id });
    res.json({ ok: true, id });
  } catch (err) {
    next(err);
  }
});

marketRouter.post('/market/:id/buy', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const id = num(req.params.id, 1, 1e9);
    limit('market-buy:' + me, 30, 60e3);

    const bought = tx(() => {
      const row = q('SELECT id, seller, item_key, item_name, qty, price, status FROM market_listings WHERE id=?').get(
        id,
      ) as
        | {
            id: number;
            seller: number;
            item_key: string;
            item_name: string;
            qty: number;
            price: number;
            status: string;
          }
        | undefined;
      if (!row || row.status !== 'open') throw new HttpError(409, 'สินค้านี้อาจถูกซื้อไปแล้ว');
      if (row.seller === me) throw new HttpError(400, 'ซื้อสินค้าของตัวเองไม่ได้');
      if (isBlocked(me, row.seller)) throw new HttpError(403, 'ไม่สามารถซื้อสินค้าจากผู้เล่นนี้ได้');

      const now = Date.now();
      const upd = q("UPDATE market_listings SET status='sold', buyer=?, sold_at=? WHERE id=? AND status='open'").run(
        me,
        now,
        id,
      );
      if (upd.changes !== 1) throw new HttpError(409, 'สินค้านี้อาจถูกซื้อไปแล้ว');

      const buyer = pubProfile(me);
      q('INSERT INTO pending_farm_bonuses(user,kind,payload,created_at) VALUES(?,?,?,?)').run(
        row.seller,
        'market_sold',
        JSON.stringify({
          listingId: row.id,
          itemKey: row.item_key,
          itemName: row.item_name,
          qty: row.qty,
          coins: row.price,
          buyerName: buyer?.look.name || 'เพื่อนบ้าน',
        }),
        now,
      );

      return row;
    });

    sendToUser(bought.seller, 'market:sold', {
      id: bought.id,
      itemName: bought.item_name,
      qty: bought.qty,
      coins: bought.price,
    });
    broadcastAll('market:update', { action: 'sold', id: bought.id });

    res.json({
      ok: true,
      item: {
        itemKey: bought.item_key,
        itemName: bought.item_name,
        qty: bought.qty,
        price: bought.price,
      },
    });
  } catch (err) {
    next(err);
  }
});

marketRouter.delete('/market/:id', (req, res, next) => {
  try {
    const me = (req as AuthedReq).user!.id;
    const id = num(req.params.id, 1, 1e9);
    const r = q("UPDATE market_listings SET status='cancelled' WHERE id=? AND seller=? AND status='open'").run(id, me);
    if (r.changes === 0) throw new HttpError(404, 'ไม่พบรายการขายนี้ หรือถูกซื้อไปแล้ว');
    broadcastAll('market:update', { action: 'cancelled', id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
