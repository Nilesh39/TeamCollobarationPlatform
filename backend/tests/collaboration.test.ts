import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { realTimeBus, RealTimeEvents } from '../src/infrastructure/realtime/realtime.emitter';
import { collaborationService } from '../src/modules/collaboration/collaboration.service';
import { signAccessToken } from '../src/utils/jwt.util';

const app = createApp();

const TENANT_A = '00000000-0000-0000-0000-000000000001';
const TENANT_B = '00000000-0000-0000-0000-000000000002';
const USER_A = '00000000-0000-0000-0000-000000000003';
const USER_B = '00000000-0000-0000-0000-000000000099';

const tokenA = signAccessToken({
  userId: USER_A,
  email: 'owner@acme.com',
  tenantId: TENANT_A,
  role: 'OWNER' as any,
  isSuperAdmin: false
});

const tokenB = signAccessToken({
  userId: USER_B,
  email: 'user@other.com',
  tenantId: TENANT_B,
  role: 'OWNER' as any,
  isSuperAdmin: false
});

describe('Phase 4 — Collaboration (Notifications, Activity Feed, Mentions, SSE Isolation)', () => {
  beforeEach(() => {
    collaborationService.attachRealtimeListeners();
  });

  it('extracts @mentions cleanly and deduplicates them', () => {
    const mentions = collaborationService.extractMentions(
      'Hey @Alice and @bob, please check with @alice on @CORE-102!'
    );
    expect(mentions).toEqual(['@alice', '@bob', '@core-102']);
  });

  it('captures real-time comment events into notifications & activity feed with tenant isolation', async () => {
    realTimeBus.broadcast(RealTimeEvents.TASK_COMMENT_ADDED, {
      tenantId: TENANT_A,
      projectId: 'proj-1',
      taskId: 'task-1',
      actorId: USER_A,
      data: {
        actorName: 'Alice',
        content: 'Please review PR @bob for release readiness.'
      }
    });

    const tenantANotifs = await collaborationService.getNotifications(TENANT_A, USER_A);
    const tenantBNotifs = await collaborationService.getNotifications(TENANT_B, USER_B);

    expect(tenantANotifs.notifications.some((n) => n.type === 'MENTION' && n.message.includes('@bob'))).toBe(true);
    expect(tenantBNotifs.notifications.some((n) => n.message.includes('@bob'))).toBe(false);

    const tenantAActivity = await collaborationService.getActivityFeed(TENANT_A, { category: 'COMMENT' });
    const tenantBActivity = await collaborationService.getActivityFeed(TENANT_B, { category: 'COMMENT' });

    expect(tenantAActivity.some((a) => a.summary.includes('@bob'))).toBe(true);
    expect(tenantBActivity.some((a) => a.summary.includes('@bob'))).toBe(false);
  });

  it('marks individual and all notifications as read strictly inside tenant', async () => {
    const created = collaborationService.createNotification({
      tenantId: TENANT_A,
      title: 'Test Alert',
      message: 'Check read status',
      type: 'TASK'
    });

    // Tenant B must not be able to read/modify Tenant A notification
    await expect(
      collaborationService.markAsRead(TENANT_B, USER_B, created.id)
    ).rejects.toThrow();

    const read = await collaborationService.markAsRead(TENANT_A, USER_A, created.id);
    expect(read.isRead).toBe(true);

    const allRes = await collaborationService.markAllAsRead(TENANT_A, USER_A);
    expect(allRes.updated).toBeGreaterThanOrEqual(0);

    const after = await collaborationService.getNotifications(TENANT_A, USER_A);
    expect(after.unreadCount).toBe(0);
  });

  it('rejects unauthenticated requests to /api/v1/realtime/stream and /trigger-test', async () => {
    const streamRes = await request(app).get('/api/v1/realtime/stream');
    expect(streamRes.status).toBe(401);

    const testRes = await request(app).post('/api/v1/realtime/trigger-test').send({ title: 'x' });
    expect(testRes.status).toBe(401);
  });

  it('rejects invalid JWT token on /api/v1/realtime/stream', async () => {
    const res = await request(app).get('/api/v1/realtime/stream?token=invalid.jwt.token');
    expect(res.status).toBe(401);
  });

  it('serves authenticated notifications endpoint', async () => {
    const notifRes = await request(app)
      .get('/api/v1/collaboration/notifications')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('X-Tenant-ID', TENANT_A);

    expect(notifRes.status).toBe(200);
    expect(notifRes.body.success).toBe(true);
    expect(Array.isArray(notifRes.body.data.notifications)).toBe(true);
  }, 15000);

  it('serves authenticated activity feed endpoint', async () => {
    const actRes = await request(app)
      .get('/api/v1/collaboration/activity')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('X-Tenant-ID', TENANT_A);

    expect(actRes.status).toBe(200);
    expect(Array.isArray(actRes.body.data)).toBe(true);
  }, 15000);

  it('isolates trigger-test broadcasts strictly within the caller tenant', async () => {
    const bcast = await request(app)
      .post('/api/v1/realtime/trigger-test')
      .set('Authorization', `Bearer ${tokenB}`)
      .set('X-Tenant-ID', TENANT_B)
      .send({ title: 'Tenant B Only', message: 'Secret message' });

    expect(bcast.status).toBe(200);
    const tenantANotifs = await collaborationService.getNotifications(TENANT_A, USER_A);
    expect(tenantANotifs.notifications.some((n) => n.title === 'Tenant B Only')).toBe(false);
  }, 15000);
});
