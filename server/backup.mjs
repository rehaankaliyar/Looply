import 'dotenv/config';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir,readdir,readFile,writeFile,copyFile,lstat } from 'node:fs/promises';
import { resolve,relative,sep,join } from 'node:path';
import pg from 'pg';

const args=process.argv.slice(2),mode=args[0],option=name=>args.includes(name)?args[args.indexOf(name)+1]:null;
function connection(value){if(!value)throw new Error('A server PostgreSQL URL is required. PGlite is not a production backup target.');const u=new URL(value);if(!['postgres:','postgresql:'].includes(u.protocol))throw new Error('Invalid PostgreSQL protocol.');return u;}
function pgEnvironment(u){return {...process.env,PGHOST:u.hostname,PGPORT:u.port||'5432',PGUSER:decodeURIComponent(u.username),PGPASSWORD:decodeURIComponent(u.password),PGDATABASE:decodeURIComponent(u.pathname.slice(1)),PGSSLMODE:process.env.PG_SSL==='true'?'verify-full':(u.searchParams.get('sslmode')||'prefer')};}
async function run(command,argv,u){await new Promise((resolve,reject)=>{const child=spawn(command,argv,{env:pgEnvironment(u),windowsHide:true,stdio:['ignore','ignore','pipe']});let failed=false;child.stderr.on('data',()=>{failed=true;});child.once('error',()=>reject(new Error(command+' is unavailable. Install matching PostgreSQL client tools and add them to PATH.')));child.once('exit',code=>code===0?resolve():reject(new Error(command+' failed'+(failed?' (diagnostics withheld to avoid exposing connection details)':'')+'. Inspect the target and client compatibility.')));});}
async function files(root,sub=''){const result=[];for(const entry of await readdir(join(root,sub),{withFileTypes:true})){const rel=join(sub,entry.name),info=await lstat(join(root,rel));if(info.isSymbolicLink())throw new Error('Symlinks are not allowed in backup input.');if(info.isDirectory())result.push(...await files(root,rel));else if(info.isFile())result.push(rel);}return result;}
const hash=async path=>{const digest=createHash('sha256');for await(const chunk of createReadStream(path))digest.update(chunk);return digest.digest('hex');};
function contained(root,rel){const path=resolve(root,rel);if(!path.startsWith(root+sep)||relative(root,path).startsWith('..'))throw new Error('Backup path escaped root.');return path;}
if(mode==='backup'){
 if(!option('--output')||!args.includes('--quiesced'))throw new Error('Usage: npm run backup -- --output NEW_DIRECTORY --quiesced. Stop all API/worker writers first.');
 const u=connection(process.env.DATABASE_URL),target=resolve(option('--output')),uploadRoot=resolve(process.env.DATA_DIR||'.data','uploads');
 await mkdir(target,{recursive:false});await mkdir(join(target,'uploads'));await run('pg_dump',['--format=custom','--no-owner','--no-privileges','--file',join(target,'database.dump')],u);
 for(const rel of await files(uploadRoot)){const dest=contained(join(target,'uploads'),rel);await mkdir(resolve(dest,'..'),{recursive:true});await copyFile(contained(uploadRoot,rel),dest);}
 const checksums={};for(const rel of await files(target))checksums[rel.split(sep).join('/')]=await hash(contained(target,rel));await writeFile(join(target,'manifest.json'),JSON.stringify({format:'looply-postgres-backup-v1',created_at:new Date().toISOString(),checksums},null,2),{flag:'wx'});console.log('Backup completed. Store the folder encrypted offsite; keep DATA_ENCRYPTION_KEY separately for restore.');
}else if(mode==='restore'){
 if(!option('--input')||!option('--uploads-output')||!args.includes('--confirm-empty-target'))throw new Error('Usage: npm run restore -- --input BACKUP --uploads-output NEW_DIRECTORY --confirm-empty-target. Set RESTORE_DATABASE_URL to a NEW empty looply_restore_* database.');
 const source=resolve(option('--input')),target=connection(process.env.RESTORE_DATABASE_URL),current=process.env.DATABASE_URL?connection(process.env.DATABASE_URL):null;
 if(!/^looply_restore_[a-z0-9_]+$/.test(decodeURIComponent(target.pathname.slice(1))))throw new Error('Restore database must be explicitly named looply_restore_* .');
 if(current&&current.hostname===target.hostname&&(current.port||'5432')===(target.port||'5432')&&current.pathname===target.pathname)throw new Error('Refusing to restore over configured application database.');
 const manifest=JSON.parse(await readFile(join(source,'manifest.json'),'utf8'));if(manifest.format!=='looply-postgres-backup-v1'||!manifest.checksums?.['database.dump'])throw new Error('Unsupported backup manifest.');
 for(const [rel,checksum] of Object.entries(manifest.checksums)){if(await hash(contained(source,rel))!==checksum)throw new Error('Backup checksum mismatch.');}
 const pool=new pg.Pool({connectionString:target.href,ssl:process.env.PG_SSL==='true'?{rejectUnauthorized:true}:false});try{const result=await pool.query("SELECT COUNT(*)::int AS n FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%' AND c.relkind IN ('r','p','v','m','S')");if(result.rows[0].n)throw new Error('Restore target is not empty.');}finally{await pool.end();}
 const uploads=resolve(option('--uploads-output'));await mkdir(uploads,{recursive:false});await run('pg_restore',['--single-transaction','--exit-on-error','--no-owner','--no-privileges','--dbname',decodeURIComponent(target.pathname.slice(1)),join(source,'database.dump')],target);
 for(const rel of Object.keys(manifest.checksums).filter(rel=>rel.startsWith('uploads'+sep)||rel.startsWith('uploads/'))){const short=rel.slice(8),dest=contained(uploads,short);await mkdir(resolve(dest,'..'),{recursive:true});await copyFile(contained(source,rel),dest);}console.log('Restore completed into the isolated database and new uploads directory. Validate with a staging instance before cutover.');
}else throw new Error('Choose backup or restore. See docs/OPERATIONS.md.');
