import express, { Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.config';
import { requestLogger } from './middlewares/logger.middleware';
import { errorHandler } from './middlewares/error.middleware';
import { globalApiRateLimiter } from './middlewares/rate-limit.middleware';
import { v1Router } from './routes/v1.router';
import { NotFoundError } from './core/errors/AppError';

export function createApp(): Express {
  const app = express();

  // Trust Vercel / reverse proxy headers
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Security & HTTP Headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'", env.CLIENT_URL]
        }
      },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
    })
  );

  // Strict CORS Allowlist
  const allowedOrigins = [
    env.CLIENT_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
    process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : undefined,
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined,
    'http://localhost:5173',
    'http://127.0.0.1:5173'
  ].filter((origin): origin is string => Boolean(origin));

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow server-to-server, curl, and same-origin requests with no Origin header
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Tenant-ID', 'X-Request-Id'],
      exposedHeaders: ['X-Request-Id', 'X-RateLimit-Limit', 'X-RateLimit-Remaining', 'Retry-After']
    })
  );

  // Request Parsers
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(cookieParser(env.COOKIE_SECRET));

  // Request Logging & Correlation ID
  app.use(requestLogger);

  // Service Root
  app.get('/', (req, res) => {
    res.json({
      service: 'AI WORK OS Backend API',
      version: '1.0.0',
      status: 'active',
      apiVersion: 'v1',
      endpoints: {
        health: '/api/v1/health',
        auth: '/api/v1/auth',
        tenants: '/api/v1/tenants',
        workspaces: '/api/v1/workspaces',
        projects: '/api/v1/projects',
        tasks: '/api/v1/tasks',
        collaboration: '/api/v1/collaboration',
        realtime: '/api/v1/realtime',
        documents: '/api/v1/documents',
        agents: '/api/v1/agents',
        aiPlanner: '/api/v1/ai-planner'
      }
    });
  });

  // API Version 1 (with global rate limiting)
  app.use('/api/v1', globalApiRateLimiter, v1Router);

  // Catch-all 404 Route
  app.use((req, res, next) => {
    next(new NotFoundError(`Resource ${req.method} ${req.originalUrl} not found.`));
  });

  // Centralized RFC-7807 Error Handler
  app.use(errorHandler);

  return app;
}
