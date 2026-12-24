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
