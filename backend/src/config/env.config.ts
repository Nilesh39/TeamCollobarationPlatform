import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const DEV_JWT_ACCESS_DEFAULT = 'ai_work_os_dev_super_secret_access_token_jwt_key_2026_xyz';
const DEV_JWT_REFRESH_DEFAULT = 'ai_work_os_dev_super_secret_refresh_token_jwt_key_2026_xyz';
const DEV_COOKIE_DEFAULT = 'ai_work_os_cookie_signing_secret_key_32_characters_minimum';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(5000),
  CLIENT_URL: z.string().default('http://localhost:5173'),

  // PostgreSQL
  DATABASE_URL: z
    .string()
    .default('postgresql://postgres:postgres@localhost:5432/ai_work_os?schema=public'),

  // Redis
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.coerce.number().default(6379),
  REDIS_PASSWORD: z.string().default('redispassword'),
  REDIS_URL: z.string().optional(),

  // JWT & Security
  JWT_ACCESS_SECRET: z.string().min(16).default(DEV_JWT_ACCESS_DEFAULT),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_SECRET: z.string().min(16).default(DEV_JWT_REFRESH_DEFAULT),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  COOKIE_SECRET: z.string().min(16).default(DEV_COOKIE_DEFAULT),

  // Demo auth toggle (explicitly disabled in production unless overridden for sandbox deploys)
  ENABLE_DEMO_AUTH: z
    .string()
    .optional()
    .transform((v) => {
      if (v === 'true') return true;
      if (v === 'false') return false;
      return process.env.NODE_ENV !== 'production';
    }),

  // Rate limiting
  GLOBAL_RATE_LIMIT_MAX: z.coerce.number().default(180),
  AI_RATE_LIMIT_MAX: z.coerce.number().default(25),

  // AI Integration
  GEMINI_API_KEY: z.string().optional().default('')
});

const parsed = envSchema.parse(process.env);

if (parsed.NODE_ENV === 'production' && !process.env.ALLOW_DEFAULT_SECRETS) {
  const weakSecrets: string[] = [];
  if (parsed.JWT_ACCESS_SECRET === DEV_JWT_ACCESS_DEFAULT) weakSecrets.push('JWT_ACCESS_SECRET');
  if (parsed.JWT_REFRESH_SECRET === DEV_JWT_REFRESH_DEFAULT) weakSecrets.push('JWT_REFRESH_SECRET');
  if (parsed.COOKIE_SECRET === DEV_COOKIE_DEFAULT) weakSecrets.push('COOKIE_SECRET');
  if (weakSecrets.length > 0) {
    console.warn(
      `[Security Warning] Production environment is using default development secrets for: ${weakSecrets.join(
        ', '
      )}. Rotate these immediately in your deployment environment.`
    );
  }
}

export const env = parsed;
