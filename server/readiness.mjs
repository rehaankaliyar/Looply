import { getConfig } from './config.mjs';
import { openDatabase,one,rows } from './db.mjs';
import { mailService } from './mail.mjs';
import { paymentService } from './payments.mjs';
const config=getConfig(),db=await openDatabase(config),checks=[];
const check=(name,passed,detail)=>checks.push({name,passed:Boolean(passed),detail});
try{
 check('server_postgresql',config.databaseUrl,'Production requires PostgreSQL; local PGlite is development only.');
 check('https_origin',new URL(config.origin).protocol==='https:','Deploy behind your configured TLS proxy.');
 check('support_contact',config.supportEmail&&config.operatorName,'Operator: Looply, Indonesia.');
 check('approved_policies',config.legalApproved,'Approve and publish the drafts before setting LEGAL_APPROVED=true.');
 check('smtp_configured',mailService(config).configured,'Owner will provision SMTP. Configuration does not prove delivery.');
 check('worker_enabled',config.jobsEnabled,'One API process runs the durable operations worker.');
 const admin=await one(db,"SELECT COUNT(*)::int AS n FROM users WHERE role='admin' AND deleted_at IS NULL AND mfa_secret IS NOT NULL");check('operator_with_mfa',admin.n>0,'Register a real operator, explicitly assign role, then enable MFA.');
 if(paymentService(config).configured){check('cash_seller_payouts',false,'Cash launch remains blocked: disbursement service and payout policy are not integrated.');check('refunds_enabled',config.refundsEnabled,'Enable only after a sandbox refund/reconciliation drill.');}
 check('worker_healthy',Boolean((await one(db,"SELECT 1 FROM worker_runs WHERE name='operations' AND last_finished>NOW()-INTERVAL '3 minutes' AND error_code IS NULL"))),'Start the API and inspect /me/staff operations.');
 const issues=await rows(db,"SELECT kind,COUNT(*)::int AS count FROM operational_issues WHERE status='open' GROUP BY kind");check('operational_issues',!issues.length,'Resolve outstanding provider issues through verified reconciliation.');
 console.log(JSON.stringify({ready:checks.every(c=>c.passed),checks,manual_checks:['HTTPS webhook and sandbox provider tests','SMTP test inbox delivery','PostgreSQL plus uploads restore drill','Real device and assistive technology review','Published policies and staffed incident process']},null,2));
 if(checks.some(c=>!c.passed))process.exitCode=1;
}finally{await db.close();}
