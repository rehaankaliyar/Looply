import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

export function getConfig(overrides = {}) {
  const production = process.env.NODE_ENV === 'production';
  const dataDir = resolve(process.env.DATA_DIR || '.data');
  mkdirSync(dataDir, { recursive: true });
  let authSecret = process.env.AUTH_SECRET;
  if (!authSecret && !production) {
    const path = resolve(dataDir, 'auth-secret');
    try { authSecret = readFileSync(path, 'utf8'); }
    catch {
      authSecret = randomBytes(48).toString('hex');
      try { writeFileSync(path, authSecret, { flag: 'wx', mode: 0o600 }); }
      catch { authSecret = readFileSync(path, 'utf8'); }
    }
  }
  if (!authSecret || authSecret.length < 32) throw new Error('AUTH_SECRET must have at least 32 characters.');
  const config = {
    production, dataDir, authSecret,
    port: Number(process.env.PORT || 3001), host: process.env.HOST || '127.0.0.1',
    origin: process.env.APP_ORIGIN || 'http://127.0.0.1:5173',
    databaseUrl: process.env.DATABASE_URL || '', pgSsl: process.env.PG_SSL === 'true',
    cookieSecure: production || process.env.COOKIE_SECURE === 'true',
    trustProxy: Number(process.env.TRUST_PROXY_HOPS || 0),
    midtransKey: process.env.MIDTRANS_SERVER_KEY || '',
    midtransClientKey: process.env.MIDTRANS_CLIENT_KEY || '',
    midtransProduction: process.env.MIDTRANS_IS_PRODUCTION === 'true',
    dataEncryptionKey:process.env.DATA_ENCRYPTION_KEY||authSecret,
    operatorName:process.env.OPERATOR_NAME||'Looply',supportEmail:process.env.SUPPORT_EMAIL||'',operatingCountry:'ID',deliveryModel:'pickup',
    smtpHost:process.env.SMTP_HOST||'',smtpPort:Number(process.env.SMTP_PORT||587),smtpSecure:process.env.SMTP_SECURE==='true',smtpRequireTls:process.env.SMTP_REQUIRE_TLS!=='false',
    smtpUser:process.env.SMTP_USER||'',smtpPass:process.env.SMTP_PASS||'',smtpFrom:process.env.SMTP_FROM||'',
    refundsEnabled:process.env.ENABLE_PROVIDER_REFUNDS==='true',jobsEnabled:process.env.JOBS_ENABLED!=='false',
    loggingEnabled:process.env.REQUEST_LOGGING==='true'||production,
    legalApproved:process.env.LEGAL_APPROVED==='true',retentionApproved:process.env.RETENTION_APPROVED==='true',analyticsEnabled:process.env.ANALYTICS_ENABLED==='true',
    verificationPolicy:process.env.VERIFICATION_POLICY||'',
    ...overrides,
  };
  const parsedOrigin = new URL(config.origin);
  if (parsedOrigin.origin !== config.origin) throw new Error('APP_ORIGIN must be an origin with no path or trailing slash.');
  if (config.production && (!config.databaseUrl || parsedOrigin.protocol !== 'https:')) throw new Error('Production requires DATABASE_URL and an HTTPS APP_ORIGIN.');
  if (!Number.isInteger(config.trustProxy) || config.trustProxy < 0) throw new Error('Invalid TRUST_PROXY_HOPS.');
  if(!Number.isInteger(config.smtpPort)||config.smtpPort<1||config.smtpPort>65535)throw new Error('Invalid SMTP_PORT.');
  if(config.supportEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.supportEmail))throw new Error('Invalid SUPPORT_EMAIL.');
  return config;
}
