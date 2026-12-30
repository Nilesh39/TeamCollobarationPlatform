import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.config';

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const startHrTime = process.hrtime();
  const startTime = new Date().toISOString();

  // Propagate or generate correlation ID for distributed tracing
  const incomingId = req.headers['x-request-id'];
  const requestId =
    typeof incomingId === 'string' && incomingId.trim().length <= 128
      ? incomingId.trim()
      : crypto.randomUUID();
  (req as any).requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  res.on('finish', () => {
    const elapsedHrTime = process.hrtime(startHrTime);
    const elapsedMs = Number((elapsedHrTime[0] * 1000 + elapsedHrTime[1] / 1e6).toFixed(2));

    const statusCode = res.statusCode;
    const method = req.method;
    const url = req.originalUrl || req.url;
    // Redact query tokens from logs (e.g. SSE ?token=...)
    const safeUrl = url.replace(/([?&]token=)[^&]+/gi, '$1[REDACTED]');
    const ip =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : req.socket.remoteAddress) || 'unknown';
    const userId = req.user?.userId || 'anonymous';
    const tenantId = req.tenantContext?.tenantId || req.headers['x-tenant-id'] || 'no-tenant';

    if (env.NODE_ENV === 'production') {
      console.log(
        JSON.stringify({
          level: statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info',
          timestamp: startTime,
          requestId,
          method,
          path: safeUrl,
          statusCode,
          durationMs: elapsedMs,
          ip,
          userId,
          tenantId
        })
      );
      return;
    }

    if (env.NODE_ENV === 'test') return;

    const statusSign = statusCode >= 500 ? '🔥' : statusCode >= 400 ? '⚠️' : '✅';
    console.log(
      `[HTTP] ${startTime} ${statusSign} ${method} ${safeUrl} ${statusCode} - ${elapsedMs}ms | reqId=${requestId.slice(0, 8)} | IP: ${ip} | User: ${userId} | Tenant: ${tenantId}`
    );
  });

  next();
}
