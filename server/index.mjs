import { getConfig } from './config.mjs';
import { openDatabase } from './db.mjs';
import { createApp } from './app.mjs';

const config=getConfig();
const db=await openDatabase(config);
const app=await createApp(db,config);
const server=app.listen(config.port,config.host,()=>{
  console.log(`Looply API: http://${config.host}:${config.port}`);
  console.log(`Database: ${config.databaseUrl?'PostgreSQL server':'disk-backed PostgreSQL (PGlite)'}. Midtrans: ${config.midtransKey&&config.midtransClientKey?'configured':'not configured'}.`);
});
let closing=false;
async function shutdown(){if(closing)return;closing=true;server.close(async()=>{await db.close();process.exit(0);});}
process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
