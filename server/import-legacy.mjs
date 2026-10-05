import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { getConfig } from './config.mjs';
import { openDatabase, one } from './db.mjs';
import { must } from './validation.mjs';

// Parse data values only. Never execute legacy SQL or evaluate its expressions.
export function readLegacyDump(sql) {
  const tables=[...sql.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?`?(\w+)`?/gi)].map(m=>m[1]);
  must(tables.every(t=>['users','items'].includes(t)),400,'Dump has additional tables. Preserve and migrate their relationships before importing.');
  must([...sql.matchAll(/INSERT INTO\s+`?(\w+)`?/gi)].every(m=>['users','items'].includes(m[1])),400,'Dump inserts into additional tables. Migrate those records explicitly.');
  const result={users:[],items:[]};
  const inserts=[];
  for(const match of sql.matchAll(/INSERT INTO\s+`?(users|items)`?\s*\(([^)]+)\)\s*VALUES\s*/gi)){
    let end=match.index+match[0].length,quoted=false;
    const start=end;
    for(;end<sql.length;end++){
      if(quoted&&sql[end]==='\\'){end++;continue;}
      if(sql[end]==="'"){
        if(quoted&&sql[end+1]==="'"){end++;continue;}
        quoted=!quoted;
      }
      if(!quoted&&sql[end]===';')break;
    }
    must(end<sql.length&&!quoted,400,'Incomplete legacy INSERT.');
    inserts.push([match[0],match[1],match[2],sql.slice(start,end)]);
  }
  for(const [,table,columnsText,valuesText]of inserts){
    const columns=columnsText.split(',').map(c=>c.trim().replaceAll('`',''));
    const records=[];let row=[],token='',quoted=false,escape=false,inRow=false,wasQuoted=false;
    const finish=()=>{const value=wasQuoted?token:token.trim();must(wasQuoted||value.toUpperCase()==='NULL'||(value!==''&&Number.isFinite(Number(value))),400,'Unsupported SQL data expression.');row.push(wasQuoted?value:value.toUpperCase()==='NULL'?null:Number(value));token='';wasQuoted=false;};
    for(let i=0;i<valuesText.length;i++){
      const ch=valuesText[i];
      if(escape){token+=({n:'\n',r:'\r',t:'\t','0':'\0',Z:'\u001a'}[ch]??ch);escape=false;continue;}
      if(quoted){
        if(ch==='\\'){escape=true;continue;}
        if(ch==="'"&&valuesText[i+1]==="'"){token+="'";i++;continue;}
        if(ch==="'"){quoted=false;continue;}
        token+=ch;continue;
      }
      if(ch==="'"){must(!token.trim(),400,'Unsupported SQL data expression.');token='';quoted=true;wasQuoted=true;continue;}
      if(ch==='('){must(!inRow,400,'Unsupported SQL data expression.');inRow=true;row=[];token='';continue;}
      if(ch===')'){finish();records.push(row);inRow=false;continue;}
      if(ch===','&&inRow){finish();continue;}
      if(inRow&&!wasQuoted)token+=ch;
    }
    must(!quoted&&!inRow,400,'Incomplete legacy SQL data.');
    for(const values of records){must(values.length===columns.length,400,'Legacy column count mismatch.');const record=Object.fromEntries(columns.map((c,i)=>[c,values[i]]));record.id??=result[table].length+1;result[table].push(record);}
  }
  must(result.users.length||result.items.length,400,'No legacy data found.');return result;
}

export async function importRecords(db,snapshot) {
  must(Array.isArray(snapshot.users)&&Array.isArray(snapshot.items),400,'Expected users and items arrays.');
  must(Object.keys(snapshot).every(k=>['users','items'].includes(k)),400,'Snapshot contains additional data that needs its own migration.');
  await db.transaction(async(tx)=>{
    const count=await one(tx,'SELECT (SELECT COUNT(*) FROM users)+(SELECT COUNT(*) FROM items) AS total');
    must(Number(count.total)===0,409,'Target must be empty. Refusing to overwrite or collide with existing identifiers.');
    for(const user of snapshot.users){
      must(Number.isInteger(user.id)&&user.id>0&&typeof user.password==='string'&&/^\$2[aby]\$/.test(user.password),400,'Invalid legacy user identifier or password hash.');
      await tx.query('INSERT INTO users(id,name,username,email,password,is_verified,created_at) VALUES($1,$2,$3,$4,$5,$6,COALESCE($7::timestamptz,NOW()))',
        [user.id,user.name,`legacy_${user.id}`,user.email.toLowerCase(),user.password,Boolean(Number(user.is_verified)),user.created_at||null]);
    }
    for(const item of snapshot.items){
      must(Number.isInteger(item.id)&&item.id>0,400,'Invalid legacy item identifier.');
      let image=item.image||null;
      if(image?.startsWith('/Looply/assets/uploads/'))image='/legacy-assets/'+image.split('/').at(-1);
      must(!image||/^https:\/\//.test(image)||/^\/legacy-assets\/[\w.-]+$/.test(image),400,'Unsafe legacy image URL. Copy local assets and update their paths before importing.');
      await tx.query(`INSERT INTO items(id,user_id,title,description,price,category,condition_status,listing_type,image,images,status,created_at)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,COALESCE($12::timestamptz,NOW()))`,
        [item.id,item.user_id,item.title,item.description||'',item.price,item.category,item.condition_status,item.listing_type,image,JSON.stringify(image?[image]:[]),item.status,item.created_at||null]);
    }
    await tx.query("SELECT setval(pg_get_serial_sequence('users','id'),COALESCE((SELECT MAX(id) FROM users),1),EXISTS(SELECT 1 FROM users))");
    await tx.query("SELECT setval(pg_get_serial_sequence('items','id'),COALESCE((SELECT MAX(id) FROM items),1),EXISTS(SELECT 1 FROM items))");
  });
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  let snapshot;
  if(process.argv[2]==='--dump')snapshot=readLegacyDump(await readFile(process.argv[3]||'database/looply.sql','utf8'));
  else if(process.argv[2])snapshot=JSON.parse(await readFile(process.argv[2],'utf8'));
  else{
    must(process.env.LEGACY_MYSQL_URL,400,'Specify --dump path.sql, a JSON snapshot, or LEGACY_MYSQL_URL. No automatic demo import.');
    const mysql=await import('mysql2/promise');const source=await mysql.createConnection(process.env.LEGACY_MYSQL_URL);
    try{
      const [tables]=await source.query('SHOW TABLES');
      must(tables.every(t=>['users','items'].includes(Object.values(t)[0])),400,'Source has additional tables; migrate them before proceeding.');
      await source.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');await source.beginTransaction();
      const [users]=await source.query('SELECT * FROM users ORDER BY id');const [items]=await source.query('SELECT * FROM items ORDER BY id');
      snapshot={users,items};await source.commit();
    }finally{await source.end();}
  }
  const db=await openDatabase(getConfig());
  try{await importRecords(db,snapshot);console.log(`Imported ${snapshot.users.length} existing users and ${snapshot.items.length} listings; source identifiers and hashes retained. Source untouched.`);}
  finally{await db.close();}
}
