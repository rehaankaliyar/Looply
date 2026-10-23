import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import { readdir, readFile, mkdir, open, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export async function openDatabase(config) {
  let db, lockPath;
  if (config.databaseUrl) {
    if(config.databaseSchema&&!/^[a-z][a-z0-9_]{2,80}$/.test(config.databaseSchema))throw new Error('Invalid database schema.');
    const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 10, connectionTimeoutMillis: 5000,
      ssl: config.pgSsl ? { rejectUnauthorized: true } : false,options:config.databaseSchema?'-c search_path='+config.databaseSchema:undefined });
    db = {
      query: (sql, args) => pool.query(sql, args),
      transaction: async (fn) => {
        const client = await pool.connect();
        try { await client.query('BEGIN'); const result = await fn(client); await client.query('COMMIT'); return result; }
        catch (error) { await client.query('ROLLBACK'); throw error; }
        finally { client.release(); }
      },
      close: () => pool.end(),
    };
  } else {
    const dir = resolve(config.dataDir, 'postgres');
    await mkdir(config.dataDir, { recursive: true });
    lockPath = resolve(config.dataDir, 'postgres.lock');
    try { const handle = await open(lockPath, 'wx'); await handle.writeFile(String(process.pid)); await handle.close(); }
    catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const pid = Number(await readFile(lockPath, 'utf8'));
      try { process.kill(pid, 0); throw new Error('Local PostgreSQL is already open. Stop the other backend/migration process first.'); }
      catch (check) { if (check.code !== 'ESRCH') throw check; }
      await unlink(lockPath);
      const handle = await open(lockPath, 'wx'); await handle.writeFile(String(process.pid)); await handle.close();
    }
    let local;
    try { local = new PGlite(dir); await local.waitReady; }
    catch (error) { await unlink(lockPath); throw error; }
    db = { query: (sql, args) => local.query(sql, args), transaction: (fn) => local.transaction(fn),
      close: async () => { await local.close(); await unlink(lockPath); } };
  }
  try { await migrate(db); } catch (error) { await db.close(); throw error; }
  return db;
}

export async function migrate(db) {
  await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
  const directory = fileURLToPath(new URL('../database/migrations/', import.meta.url));
  await db.transaction(async (tx) => {
    // Also serialize migrations when multiple production API workers start together.
    await tx.query('LOCK TABLE schema_migrations IN EXCLUSIVE MODE');
    for (const name of (await readdir(directory)).filter((n) => n.endsWith('.sql')).sort()) {
      if ((await tx.query('SELECT name FROM schema_migrations WHERE name=$1', [name])).rows.length) continue;
      const sql = await readFile(resolve(directory, name), 'utf8');
      if ('exec' in tx) await tx.exec(sql); else await tx.query(sql);
      await tx.query('INSERT INTO schema_migrations(name) VALUES($1)', [name]);
    }
  });
}

export async function one(db, sql, args = []) { return (await db.query(sql, args)).rows[0]; }
export async function rows(db, sql, args = []) { return (await db.query(sql, args)).rows; }
