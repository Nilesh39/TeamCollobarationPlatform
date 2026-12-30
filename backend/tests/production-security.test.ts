import { describe, it, expect, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { redis } from '../src/infrastructure/redis/redis.client';
import { documentService } from '../src/modules/documents/document.service';
import { ragAssistantService } from '../src/modules/agents/rag-assistant.service';
import { signAccessToken } from '../src/utils/jwt.util';

const app = createApp();

const TENANT_A = '00000000-0000-0000-0000-000000000001';
const USER_A = '00000000-0000-0000-0000-000000000003';

const tokenA = signAccessToken({
  userId: USER_A,
  email: 'owner@acme.com',
  tenantId: TENANT_A,
  role: 'OWNER' as any,
  isSuperAdmin: false
});

describe('Phase 5 & 6 — Document Intelligence, Production Security, Rate Limits & Health', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
  });

  it('sets Helmet security headers, hides X-Powered-By, and attaches X-Request-Id', async () => {
    const res = await request(app).get('/api/v1/health/live');
    expect(res.status).toBe(200);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-request-id']).toBeDefined();
    expect(res.body.data.status).toBe('alive');
  });

  it('exposes /api/v1/health/ready and runtime memory/AI config telemetry on /api/v1/health', async () => {
    const readyRes = await request(app).get('/api/v1/health/ready');
    expect(readyRes.status).toBe(200);
    expect(['ready', 'ready_degraded']).toContain(readyRes.body.data.status);

    const healthRes = await request(app).get('/api/v1/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.data.memory).toBeDefined();
    expect(typeof healthRes.body.data.services.ai.geminiConfigured).toBe('boolean');
  });

  it('blocks demo-token authentication bypass when NODE_ENV=production', async () => {
    process.env.NODE_ENV = 'production';
    const res = await request(app)
      .get('/api/v1/collaboration/notifications')
      .set('Authorization', 'Bearer demo-jwt-token-xyz')
      .set('X-Tenant-ID', TENANT_A);

    expect(res.status).toBe(401);
  });

  it('rejects disallowed CORS origins without echoing Access-Control-Allow-Origin', async () => {
    const res = await request(app)
      .get('/api/v1/health/live')
      .set('Origin', 'https://malicious-site.example');

    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('tracks atomic Redis/fallback rate limit counters with fixed expiry window', async () => {
    const key = `rl:test:${Date.now()}`;
    const c1 = await redis.incrWithExpiry(key, 60);
    const c2 = await redis.incrWithExpiry(key, 60);
    const c3 = await redis.incrWithExpiry(key, 60);
    expect(c1).toBe(1);
    expect(c2).toBe(2);
    expect(c3).toBe(3);
  });

  it('attaches rate-limit headers on API v1 responses', async () => {
    const res = await request(app)
      .get('/api/v1/collaboration/notifications')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('X-Tenant-ID', TENANT_A);

    expect(res.status).toBe(200);
    expect(res.headers['x-ratelimit-limit']).toBeDefined();
    expect(res.headers['x-ratelimit-remaining']).toBeDefined();
  });

  it('summarizes indexed documents and returns structured intelligence', async () => {
    const uploaded = await documentService.uploadAndIndexDocument(
      TENANT_A,
      USER_A,
      '00000000-0000-0000-0000-000000000010',
      {
        buffer: Buffer.from(
          'Architecture Specification: Multi-tenant isolation uses PostgreSQL 16 and pgvector. Action: finalize deployment security review before launch.'
        ),
        originalname: 'arch_spec.txt',
        mimetype: 'text/plain',
        size: 136
      },
      'Architecture Spec'
    );

    const summary = await documentService.summarizeDocument(TENANT_A, uploaded.document.id);
    expect(summary.documentId).toBe(uploaded.document.id);
    expect(summary.executiveSummary.length).toBeGreaterThan(10);
    expect(Array.isArray(summary.keyTakeaways)).toBe(true);
    expect(Array.isArray(summary.topics)).toBe(true);

    await documentService.deleteDocument(TENANT_A, uploaded.document.id);
  }, 30000);

  it('creates and deletes AI Assistant chat sessions with strict user/tenant ownership', async () => {
    const session = await ragAssistantService.getOrCreateSession(TENANT_A, USER_A, undefined, 'Temp Session');
    const deleted = await ragAssistantService.deleteSession(TENANT_A, USER_A, session.id);
    expect(deleted).toEqual({ id: session.id, deleted: true });

    await expect(
      ragAssistantService.deleteSession(TENANT_A, USER_A, session.id)
    ).rejects.toThrow();
  });
});
