import * as path from 'path';
import * as dotenv from 'dotenv';
import { z } from 'zod';

// Load root .env if present (in production, env vars are injected by the host)
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  API_PREFIX: z.string().default('api/v1'),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:3001'),

  JWT_ADMIN_ACCESS_SECRET: z.string().min(32, 'JWT_ADMIN_ACCESS_SECRET must be >= 32 chars'),
  JWT_ADMIN_REFRESH_SECRET: z.string().min(32, 'JWT_ADMIN_REFRESH_SECRET must be >= 32 chars'),
  JWT_CUSTOMER_ACCESS_SECRET: z.string().min(32).default('dev_customer_access_placeholder_32_chars_min'),
  JWT_CUSTOMER_REFRESH_SECRET: z.string().min(32).default('dev_customer_refresh_placeholder_32_chars_min'),
  JWT_VENDOR_ACCESS_SECRET: z.string().min(32).optional(),
  JWT_VENDOR_REFRESH_SECRET: z.string().min(32).optional(),
  ORDER_TRACKING_HMAC_SECRET: z.string().min(32).default('dev_order_tracking_hmac_placeholder_32_chars'),
  CHAT_TOKEN_SECRET: z.string().min(32).default('dev_chat_token_secret_placeholder_32_chars_0'),

  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  COOKIE_DOMAIN: z.string().optional(),

  GEMINI_API_KEY: z.string().trim().optional(),
  GEMINI_MODEL: z.string().trim().default('gemini-3.5-flash-lite'),
  GEMINI_MODELS: z.string().trim().optional(),

  // Email Delivery (Resend API OR Gmail / Custom SMTP)
  RESEND_API_KEY: z.string().trim().optional(),
  EMAIL_FROM: z.string().trim().default('HAGATY <no-reply@hagaty.shop>'),
  SMTP_HOST: z.string().trim().optional(),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  SMTP_USER: z.string().trim().optional(),
  SMTP_PASS: z.string().trim().optional(),
  NEXT_PUBLIC_SITE_URL: z.string().trim().default('https://hagaty.shop'),
});

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cachedEnv) return cachedEnv;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}

/**
 * Strictly isolated Vendor JWT secret resolver.
 * - NEVER falls back to Admin or Customer JWT secrets.
 * - In production, explicitly rejects Vendor Auth if dedicated secrets are not configured.
 * - In development/test, uses dedicated dev-only vendor secrets if omitted.
 */
export function getVendorJwtSecrets(): { accessSecret: string; refreshSecret: string } {
  const env = getEnv();
  const accessSecret = env.JWT_VENDOR_ACCESS_SECRET;
  const refreshSecret = env.JWT_VENDOR_REFRESH_SECRET;

  if (accessSecret && refreshSecret) {
    if (
      accessSecret === env.JWT_ADMIN_ACCESS_SECRET ||
      refreshSecret === env.JWT_ADMIN_REFRESH_SECRET
    ) {
      throw new Error(
        'Security misconfiguration: JWT_VENDOR_* secrets must NEVER equal JWT_ADMIN_* secrets',
      );
    }
    return { accessSecret, refreshSecret };
  }

  if (env.NODE_ENV === 'production') {
    throw new Error(
      'Vendor Auth disabled: JWT_VENDOR_ACCESS_SECRET and JWT_VENDOR_REFRESH_SECRET must be explicitly set in production .env',
    );
  }

  return {
    accessSecret: accessSecret || 'dev_isolated_vendor_access_secret_32_chars_min_01',
    refreshSecret: refreshSecret || 'dev_isolated_vendor_refresh_secret_32_chars_min_02',
  };
}
