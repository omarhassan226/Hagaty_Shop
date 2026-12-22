/**
 * HAGATY Platform — PM2 Production Process Manager Config
 * Run on Contabo VPS:
 *   pm2 startOrReload ecosystem.config.cjs --update-env
 *   pm2 save
 */
const fs = require('fs');
const path = require('path');

function loadRootEnv() {
  const envPath = path.resolve(__dirname, '.env');
  const vars = { NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1' };
  if (!fs.existsSync(envPath)) return vars;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    vars[key] = val;
  }
  return vars;
}

const rootEnv = loadRootEnv();

module.exports = {
  apps: [
    {
      name: 'hagaty-api',
      cwd: path.resolve(__dirname, 'apps/api'),
      script: 'dist/main.js',
      instances: 1, // Single instance required for Socket.IO in-memory adapter
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '600M',
      env: {
        ...rootEnv,
        NODE_ENV: 'production',
        API_PORT: rootEnv.API_PORT || '4000',
      },
      error_file: path.resolve(__dirname, 'logs/api-error.log'),
      out_file: path.resolve(__dirname, 'logs/api-out.log'),
      time: true,
    },
    {
      name: 'hagaty-storefront',
      cwd: path.resolve(__dirname, 'apps/storefront'),
      script: 'node_modules/next/dist/bin/next',
      args: `start -p ${rootEnv.STOREFRONT_PORT || '3000'} -H ${rootEnv.APP_HOST || '127.0.0.1'}`,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '700M',
      env: {
        ...rootEnv,
        NODE_ENV: 'production',
        PORT: rootEnv.STOREFRONT_PORT || '3000',
      },
      error_file: path.resolve(__dirname, 'logs/storefront-error.log'),
      out_file: path.resolve(__dirname, 'logs/storefront-out.log'),
      time: true,
    },
    {
      name: 'hagaty-admin',
      cwd: path.resolve(__dirname, 'apps/admin'),
      script: 'node_modules/next/dist/bin/next',
      args: `start -p ${rootEnv.ADMIN_PORT || '3001'} -H ${rootEnv.APP_HOST || '127.0.0.1'}`,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '600M',
      env: {
        ...rootEnv,
        NODE_ENV: 'production',
        PORT: rootEnv.ADMIN_PORT || '3001',
      },
      error_file: path.resolve(__dirname, 'logs/admin-error.log'),
      out_file: path.resolve(__dirname, 'logs/admin-out.log'),
      time: true,
    },
  ],
};
