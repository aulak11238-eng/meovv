import test from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unlinkSync } from 'node:fs';

const testDb = join(tmpdir(), `pvg-test-${process.pid}-${Date.now()}.db`);
process.env.DB_FILE = testDb;

const { db, q } = await import('../src/server/db.js');
const {
  authenticateToken,
  cleanText,
  loginUser,
  recoverAccount,
  registerUser,
  setRecoveryPin,
} = await import('../src/server/auth.js');
const { calcPrizeCoins, prizeForRank, seasonAt } = await import('../src/server/config/gameCatalog.js');

test.after(() => {
  try {
    db.close();
    unlinkSync(testDb);
  } catch {
    // ignore cleanup error
  }
});

test('seasonAt returns consistent 7-day season metadata', () => {
  const s = seasonAt(Date.UTC(2026, 11, 10));
  assert.ok(s.id.startsWith('S'));
  assert.equal(s.end - s.start, 7 * 86400e3);
});

test('prizeForRank and calcPrizeCoins scale cleanly by player level', () => {
  const rank1 = prizeForRank(1);
  assert.ok(rank1);
  assert.equal(rank1.id, 'c1');
  assert.equal(calcPrizeCoins(rank1, 45), 1500000);
  assert.ok(calcPrizeCoins(rank1, 5) < calcPrizeCoins(rank1, 45));
});

test('cleanText preserves pixel sticker codes while neutralizing HTML tags', () => {
  const cleaned = cleanText('<script>alert(1)</script> [sticker:veg:17] สวัสดี', 120);
  assert.ok(!cleaned.includes('<script>'));
  assert.ok(cleaned.includes('[sticker:veg:17]'));
  assert.ok(cleaned.includes('สวัสดี'));
});

test('register, login, set recovery PIN, recover password, and invalidate old sessions', () => {
  const reg = registerUser('127.0.0.1', { user: 'farmer_test1', pass: 'secret123', name: 'ชาวสวนทดสอบ' });
  assert.ok(reg.token);
  assert.ok(authenticateToken(reg.token));

  const uid = Number(reg.id);
  setRecoveryPin(uid, '987654');

  const recovered = recoverAccount('127.0.0.2', {
    user: 'farmer_test1',
    pin: '987654',
    newPass: 'newpass999',
  });
  assert.ok(recovered.token);
  // Old session must be invalidated
  assert.equal(authenticateToken(reg.token), null);
  // New password works
  const loggedIn = loginUser('127.0.0.3', { user: 'farmer_test1', pass: 'newpass999' });
  assert.equal(loggedIn.id, reg.id);

  // Verify database tables from migration v3 exist
  const tables = (q("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map((r) => r.name);
  for (const required of ['guilds', 'guild_members', 'contest_entries', 'contest_votes', 'economy_ledgers', 'liveops_events']) {
    assert.ok(tables.includes(required), `Missing table: ${required}`);
  }
});
