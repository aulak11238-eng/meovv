import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const DB_FILE = process.env.DB_FILE || resolve(process.cwd(), 'data/farm.db');

let db: DatabaseSync;
try {
  mkdirSync(dirname(DB_FILE), { recursive: true });
  db = new DatabaseSync(DB_FILE);
} catch (error) {
  console.error(`[database] Cannot open SQLite database at "${DB_FILE}".`);
  console.error(error);
  process.exit(1);
}

db.exec(`
  PRAGMA journal_mode=WAL;
  PRAGMA synchronous=NORMAL;
  PRAGMA foreign_keys=ON;
  CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    applied_at INTEGER NOT NULL
  );
`);

interface Migration {
  version: number;
  name: string;
  sql: string;
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'base_tables',
    sql: `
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
    `,
  },
  {
    version: 2,
    name: 'optimistic_saves_and_social_features',
    sql: `
      CREATE TABLE IF NOT EXISTS friend_helps(
        from_u INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        to_u INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        day TEXT NOT NULL,
        count INTEGER NOT NULL DEFAULT 0,
        upd INTEGER NOT NULL,
        PRIMARY KEY(from_u, to_u, day)
      );
      CREATE TABLE IF NOT EXISTS pending_farm_bonuses(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        kind TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        consumed INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_pending_bonuses ON pending_farm_bonuses(user, consumed);
      CREATE TABLE IF NOT EXISTS market_listings(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        seller INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        item_key TEXT NOT NULL,
        item_name TEXT NOT NULL,
        qty INTEGER NOT NULL,
        price INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        buyer INTEGER REFERENCES users(id) ON DELETE SET NULL,
        created_at INTEGER NOT NULL,
        sold_at INTEGER
      );
      CREATE INDEX IF NOT EXISTS idx_market_status ON market_listings(status, created_at DESC);
      CREATE TABLE IF NOT EXISTS coop_contributions(
        season INTEGER NOT NULL,
        user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        amount INTEGER NOT NULL DEFAULT 0,
        claimed INTEGER NOT NULL DEFAULT 0,
        upd INTEGER NOT NULL,
        PRIMARY KEY(season, user)
      );
    `,
  },
  {
    version: 3,
    name: 'guilds_contest_liveops_recovery',
    sql: `
      CREATE TABLE IF NOT EXISTS economy_ledgers(
        user INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        verified_coins INTEGER NOT NULL DEFAULT 0,
        cargo_done INTEGER NOT NULL DEFAULT 0,
        craft_done INTEGER NOT NULL DEFAULT 0,
        pest_hits INTEGER NOT NULL DEFAULT 0,
        last_action_at INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS farm_actions(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        kind TEXT NOT NULL,
        detail TEXT NOT NULL,
        coins_delta INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_farm_actions_user ON farm_actions(user, created_at DESC);
      CREATE TABLE IF NOT EXISTS contest_entries(
        season INTEGER NOT NULL,
        user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        snapshot TEXT NOT NULL,
        votes INTEGER NOT NULL DEFAULT 0,
        score INTEGER NOT NULL DEFAULT 0,
        upd INTEGER NOT NULL,
        PRIMARY KEY(season, user)
      );
      CREATE TABLE IF NOT EXISTS contest_votes(
        season INTEGER NOT NULL,
        voter INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        target INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        upd INTEGER NOT NULL,
        PRIMARY KEY(season, voter, target)
      );
      CREATE TABLE IF NOT EXISTS guilds(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        name_lc TEXT UNIQUE NOT NULL,
        tag TEXT NOT NULL,
        icon INTEGER NOT NULL DEFAULT 0,
        owner INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        level INTEGER NOT NULL DEFAULT 1,
        xp INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS guild_members(
        guild_id INTEGER NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
        user INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role TEXT NOT NULL DEFAULT 'member',
        joined_at INTEGER NOT NULL,
        PRIMARY KEY(guild_id, user)
      );
      CREATE TABLE IF NOT EXISTS guild_contrib(
        guild_id INTEGER NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
        user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        amount INTEGER NOT NULL DEFAULT 0,
        upd INTEGER NOT NULL,
        PRIMARY KEY(guild_id, user)
      );
      CREATE TABLE IF NOT EXISTS liveops_events(
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        season_theme TEXT NOT NULL,
        xp_mult REAL NOT NULL DEFAULT 1,
        coin_mult REAL NOT NULL DEFAULT 1,
        active_until INTEGER NOT NULL
      );
    `,
  },
];

function runMigrations() {
  const applied = new Set<number>(
    (db.prepare('SELECT version FROM schema_migrations').all() as { version: number }[]).map((r) => r.version),
  );
  for (const m of MIGRATIONS) {
    if (applied.has(m.version)) continue;
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(m.sql);
      db.prepare('INSERT INTO schema_migrations(version, name, applied_at) VALUES(?,?,?)').run(
        m.version,
        m.name,
        Date.now(),
      );
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
  const saveCols = db.prepare('PRAGMA table_info(saves)').all() as { name: string }[];
  if (!saveCols.some((c) => c.name === 'version')) {
    db.exec('ALTER TABLE saves ADD COLUMN version INTEGER NOT NULL DEFAULT 1;');
  }
  const userCols = db.prepare('PRAGMA table_info(users)').all() as { name: string }[];
  if (!userCols.some((c) => c.name === 'recovery_hash')) {
    db.exec('ALTER TABLE users ADD COLUMN recovery_hash TEXT NOT NULL DEFAULT "";');
  }
  if (!userCols.some((c) => c.name === 'recovery_salt')) {
    db.exec('ALTER TABLE users ADD COLUMN recovery_salt TEXT NOT NULL DEFAULT "";');
  }
}

runMigrations();

export { db };
export const q = (sql: string) => db.prepare(sql);
export const tx = <T>(fn: () => T): T => {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
};
