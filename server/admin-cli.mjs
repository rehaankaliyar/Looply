import { getConfig } from './config.mjs';
import { openDatabase,one } from './db.mjs';
import { audit } from './operations-common.mjs';
const args=process.argv.slice(2),option=name=>args[args.indexOf(name)+1];
const email=args.includes('--email')?option('--email'):null,role=args.includes('--role')?option('--role'):null;
if(!email||!['user','moderator','admin'].includes(role)||!args.includes('--confirm-role-change'))throw new Error('Usage: npm run admin:role -- --email registered@example.com --role moderator --confirm-role-change. Stop the local API first. No accounts are created.');
const db=await openDatabase(getConfig());
try{await db.transaction(async tx=>{const user=await one(tx,'SELECT id,role FROM users WHERE LOWER(email)=$1 AND deleted_at IS NULL FOR UPDATE',[email.toLowerCase()]);if(!user)throw new Error('Existing active account not found. Register the intended person first.');if(user.role===role)throw new Error('Account already has this role.');await tx.query('UPDATE users SET role=$2 WHERE id=$1',[user.id,role]);await tx.query('DELETE FROM sessions WHERE user_id=$1',[user.id]);await audit(tx,user.id,'offline_role_change','user',user.id,{previous:user.role,role,source:'explicit_operator_cli'});});console.log('Role updated; previous sessions revoked. Sign in again and enable MFA before financial administration.');}finally{await db.close();}
