import { Request, Response } from 'express';
import { realTimeBus, RealTimeEvents } from '../../infrastructure/realtime/realtime.emitter';
import { sendSuccess } from '../../utils/response.util';
import { verifyAccessToken } from '../../utils/jwt.util';
import { env } from '../../config/env.config';
import { UnauthorizedError } from '../../core/errors/AppError';
import { ErrorCode } from '../../core/constants/error-codes';

function getAllowedOrigin(originHeader?: string): string | undefined {
  if (!originHeader) return undefined;
  const allowed = [
    env.CLIENT_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
    process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : undefined,
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined,
    'http://localhost:5173',
    'http://127.0.0.1:5173'
  ].filter((o): o is string => Boolean(o));

  return allowed.includes(originHeader) ? originHeader : undefined;
}

export class RealtimeController {
  /**
   * Authenticates and opens a tenant-isolated Server-Sent Events (SSE) stream.
   * Supports Bearer header or `?token=` query param (required for native EventSource).
   */
  streamEvents(req: Request, res: Response): void {
    const authHeader = req.headers.authorization;
    const queryToken = typeof req.query.token === 'string' ? req.query.token : undefined;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : queryToken;

    let userTenantId: string | undefined;
    let userId: string | undefined;

    if (!token) {
      throw new UnauthorizedError('Authentication token required for real-time stream.', ErrorCode.UNAUTHORIZED);
    }

    const demoAllowed = env.NODE_ENV !== 'production' && env.ENABLE_DEMO_AUTH;
    if (demoAllowed && (token === 'demo-jwt-token-xyz' || token.startsWith('demo-'))) {
      userTenantId = (req.query.tenantId as string) || '00000000-0000-0000-0000-000000000001';
      userId = '00000000-0000-0000-0000-000000000003';
    } else {
      const payload = verifyAccessToken(token);
      userTenantId = payload.tenantId;
      userId = payload.userId;
      // Only allow overriding tenantId via query if it matches token claim (or super admin)
      const requestedTenant = typeof req.query.tenantId === 'string' ? req.query.tenantId : undefined;
      if (requestedTenant && requestedTenant !== payload.tenantId && payload.isSuperAdmin) {
        userTenantId = requestedTenant;
      }
    }

    const tenantId = userTenantId || '00000000-0000-0000-0000-000000000001';

    // Set strict SSE headers (no wildcard CORS)
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    const safeOrigin = getAllowedOrigin(req.headers.origin);
    if (safeOrigin) {
      res.setHeader('Access-Control-Allow-Origin', safeOrigin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    }
    res.flushHeaders?.();

    const welcomeData = JSON.stringify({
      type: 'connected',
      message: 'AI WORK OS Real-Time Event Stream connected securely.',
      tenantId,
      userId,
      timestamp: new Date().toISOString()
    });
    res.write(`event: connected\ndata: ${welcomeData}\n\n`);

    // Strictly tenant-isolated event listener (prevents cross-tenant data leaks)
    const tenantEventListener = (payload: any) => {
      if (payload?.tenantId !== tenantId) return;
      try {
        const eventName = payload.event || 'notification';
        res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
      } catch {
        // Stream closed
      }
    };

    realTimeBus.on(`tenant:${tenantId}`, tenantEventListener);

    // Keep-alive heartbeat every 20 seconds
    const heartbeatInterval = setInterval(() => {
      try {
        res.write(`: ping ${new Date().toISOString()}\n\n`);
      } catch {
        clearInterval(heartbeatInterval);
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeatInterval);
      realTimeBus.off(`tenant:${tenantId}`, tenantEventListener);
    });
  }

  /**
   * Broadcasts an authenticated real-time notification within the caller's tenant.
   */
  triggerTestNotification(req: Request, res: Response): void {
    const tenantId = req.tenantContext!.tenantId;
    const actorId = req.user!.userId;
    const title = req.body.title || 'Live Collaboration Event';
    const message =
      req.body.message || 'Real-time SSE event synchronized across all active tenant sessions.';
    const type = req.body.type || 'SYSTEM';

    const notificationData = {
      id: `notif-${Date.now()}`,
      title,
      message,
      type,
      createdAt: new Date().toISOString(),
      read: false
    };

    realTimeBus.broadcast(RealTimeEvents.NOTIFICATION, {
      tenantId,
      actorId,
      data: notificationData
    });

    sendSuccess(res, notificationData, 'Real-time notification broadcasted within tenant.');
  }
}

export const realtimeController = new RealtimeController();
