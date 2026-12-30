import { Request, Response } from 'express';
import { prisma } from '../../infrastructure/database/prisma';
import { redis } from '../../infrastructure/redis/redis.client';
import { sendSuccess } from '../../utils/response.util';
import { env } from '../../config/env.config';

export class HealthController {
  /**
   * Liveness probe — fast, dependency-free check used by container orchestrators.
   */
  getLive(_req: Request, res: Response): void {
    sendSuccess(
      res,
      {
        status: 'alive',
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString()
      },
      'Service is alive.'
    );
  }

  /**
   * Readiness probe — checks database connectivity (returns 503 only in strict prod if DB is down).
   */
  async getReady(_req: Request, res: Response): Promise<void> {
    let dbReady = false;
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbReady = true;
    } catch {
      dbReady = false;
    }

    const redisReady = redis.isHealthy();
    const isStrictProd = env.NODE_ENV === 'production' && process.env.REQUIRE_DB_READY === 'true';

    if (isStrictProd && !dbReady) {
      res.status(503).json({
        success: false,
        status: 'not_ready',
        services: {
          database: 'unavailable',
          redis: redisReady ? 'connected' : 'in_memory_fallback'
        },
        timestamp: new Date().toISOString()
      });
      return;
    }

    sendSuccess(
      res,
      {
        status: dbReady ? 'ready' : 'ready_degraded',
        services: {
          database: dbReady ? 'connected' : 'offline_fallback',
          redis: redisReady ? 'connected' : 'in_memory_fallback'
        },
        timestamp: new Date().toISOString()
      },
      'Service readiness checked.'
    );
  }

  /**
   * Detailed service health & runtime telemetry.
   */
  async getHealth(_req: Request, res: Response): Promise<void> {
    const startTime = Date.now();
    let dbStatus = 'healthy';
    let dbError: string | null = null;

    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch (err: any) {
      dbStatus = 'degraded_or_offline';
      dbError = env.NODE_ENV === 'production' ? 'Database unreachable' : err.message;
    }

    const redisStatus = redis.isHealthy() ? 'connected' : 'in_memory_fallback';
    const mem = process.memoryUsage();

    sendSuccess(
      res,
      {
        service: 'ai-work-os-backend',
        status: dbStatus === 'healthy' ? 'healthy' : 'operational_with_degraded_db',
        uptimeSeconds: Math.floor(process.uptime()),
        latencyMs: Date.now() - startTime,
        environment: env.NODE_ENV,
        memory: {
          rssMb: Math.round(mem.rss / 1024 / 1024),
          heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
          heapTotalMb: Math.round(mem.heapTotal / 1024 / 1024)
        },
        services: {
          database: {
            status: dbStatus,
            error: dbError
          },
          redis: {
            status: redisStatus
          },
          ai: {
            geminiConfigured: Boolean(env.GEMINI_API_KEY)
          }
        }
      },
      'Service health telemetry retrieved.'
    );
  }
}

export const healthController = new HealthController();
