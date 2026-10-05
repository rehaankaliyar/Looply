import { getConfig } from './config.mjs';
import { openDatabase } from './db.mjs';
const db = await openDatabase(getConfig());
console.log('PostgreSQL migrations applied. No demo accounts or transactions seeded.');
await db.close();
