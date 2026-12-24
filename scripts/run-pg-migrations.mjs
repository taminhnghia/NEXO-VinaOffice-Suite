import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import pg from 'pg';

const { Pool } = pg;
const cmd = process.argv[2] || '--status';
const dir = path.resolve('database/migrations');

const files = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.sql') && !f.endsWith('_down.sql'))
  .sort();

if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL) {
  console.log(
    JSON.stringify(
      {
        ok: false,
        status: 'BLOCKED_DATABASE_URL_MISSING',
        message: 'Set DATABASE_URL (Neon or managed PostgreSQL) before executing migrations.',
        availableMigrations: files.map((f) => f.replace(/\.sql$/, '')),
      },
      null,
      2
    )
  );
  process.exit(cmd === '--status' ? 0 : 1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || process.env.POSTGRES_URL,
  ssl: process.env.PG_SSL === 'false' ? false : { rejectUnauthorized: process.env.PG_SSL_REJECT_UNAUTHORIZED !== 'false' },
});

try {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(64) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      checksum VARCHAR(64) NOT NULL
    )
  `);
  const applied = (await pool.query('SELECT version, applied_at, checksum FROM schema_migrations ORDER BY version ASC')).rows;

  if (cmd === '--status') {
    console.log(JSON.stringify({ ok: true, applied, available: files.map((f) => f.replace(/\.sql$/, '')) }, null, 2));
  } else if (cmd === '--up') {
    const done = new Set(applied.map((r) => r.version));
    const ran = [];
    for (const f of files) {
      const version = f.replace(/\.sql$/, '');
      if (done.has(version)) continue;
      const sql = fs.readFileSync(path.join(dir, f), 'utf8');
      const checksum = crypto.createHash('sha256').update(sql).digest('hex').slice(0, 32);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query(
          'INSERT INTO schema_migrations (version, checksum) VALUES ($1, $2) ON CONFLICT (version) DO UPDATE SET checksum = EXCLUDED.checksum',
          [version, checksum]
        );
        await client.query('COMMIT');
        ran.push({ version, checksum });
      } catch (err) {
        try { await client.query('ROLLBACK'); } catch { /* ignore */ }
        throw err;
      } finally {
        client.release();
      }
    }
    console.log(JSON.stringify({ ok: true, action: 'up', ran }, null, 2));
  } else if (cmd === '--down') {
    const last = applied[applied.length - 1];
    if (!last) {
      console.log(JSON.stringify({ ok: true, action: 'down', message: 'No applied migrations.' }));
    } else {
      const downFile = path.join(dir, `${last.version}_down.sql`);
      if (!fs.existsSync(downFile)) throw new Error(`Missing rollback file: ${downFile}`);
      const sql = fs.readFileSync(downFile, 'utf8');
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('DELETE FROM schema_migrations WHERE version = $1', [last.version]);
        await client.query('COMMIT');
        console.log(JSON.stringify({ ok: true, action: 'down', rolledBack: last.version }, null, 2));
      } catch (err) {
        try { await client.query('ROLLBACK'); } catch { /* ignore */ }
        throw err;
      } finally {
        client.release();
      }
    }
  } else {
    throw new Error(`Unknown flag: ${cmd} (use --status, --up, or --down)`);
  }
} finally {
  await pool.end();
}
