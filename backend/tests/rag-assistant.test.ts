import { describe, it, expect, vi, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { documentExtractorService } from '../src/modules/documents/document-extractor.service';
import { embeddingService } from '../src/modules/documents/embedding.service';
import { documentService } from '../src/modules/documents/document.service';
import { ragAssistantService } from '../src/modules/agents/rag-assistant.service';

const app = createApp();
const DEMO_TOKEN = 'demo-jwt-token-xyz';
const DEMO_TENANT_ID = '00000000-0000-0000-0000-000000000001';
const OTHER_TENANT_ID = '00000000-0000-0000-0000-000000000002';
const DEMO_WORKSPACE_ID = '00000000-0000-0000-0000-000000000011';

describe('AI Workspace Assistant & pgvector RAG Pipeline Tests', { timeout: 35000 }, () => {
  // --------------------------------------------------------
  // 1. Text Extraction & Chunking
  // --------------------------------------------------------
  describe('Text Extraction & LangChain Chunking', () => {
    it('should extract text from plain text and markdown buffers', async () => {
      const buffer = Buffer.from('# Architecture Document\n\nAI WORK OS utilizes PostgreSQL 16 with pgvector.');
      const result = await documentExtractorService.extractText(buffer, 'text/markdown', 'architecture.md');
      expect(result.text).toContain('PostgreSQL 16 with pgvector');
    });

    it('should extract text and split into semantic chunks with metadata', async () => {
      const sampleText = `
        The AI WorkOS platform is a collaborative workspace system.
        It integrates Google Gemini API with pgvector semantic memory.
        Multi-tenant isolation guarantees that documents remain strictly private.
        Role-based access control guards every operation across the tenant.
      `;
      const buffer = Buffer.from(sampleText);
      const processed = await documentExtractorService.processAndChunkDocument(
        buffer,
        'text/plain',
        'overview.txt',
        { workspaceId: DEMO_WORKSPACE_ID }
      );

      expect(processed.rawText.length).toBeGreaterThan(50);
      expect(processed.chunks.length).toBeGreaterThan(0);
      expect(processed.chunks[0].chunkIndex).toBe(0);
      expect(processed.chunks[0].tokenCount).toBeGreaterThan(0);
      expect(processed.chunks[0].metadata.filename).toBe('overview.txt');
    });

    it('should handle mock DOCX and PDF text processing cleanly', async () => {
      const mockDocxText = 'Sprint Q4 Review: Core platform architecture completed with 68% velocity.';
      const buffer = Buffer.from(mockDocxText);
      const result = await documentExtractorService.extractText(
        buffer,
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'review.docx'
      );
      expect(result.text).toBeDefined();
    });
  });

  // --------------------------------------------------------
  // 2. 768-Dimensional Vector Embeddings & Similarity
  // --------------------------------------------------------
  describe('768-Dimensional Vector Embeddings & Similarity', () => {
    it('should generate a normalized 768-dimensional float embedding vector', async () => {
      const text = 'PostgreSQL pgvector cosine distance search for enterprise tasks';
      const embedding = await embeddingService.generateEmbedding(text);

      expect(embedding).toHaveLength(768);
      // Verify normalization: magnitude ~ 1.0
      let magSq = 0;
      for (const v of embedding) magSq += v * v;
      expect(Math.sqrt(magSq)).toBeCloseTo(1.0, 1);
    });

    it('should compute high cosine similarity between semantically similar queries', async () => {
      const emb1 = await embeddingService.generateEmbedding('PostgreSQL database query performance');
      const emb2 = await embeddingService.generateEmbedding('PostgreSQL database query performance optimization');
      const embDissimilar = await embeddingService.generateEmbedding('Banana fruit smoothie recipe with strawberries');

      const simHigh = embeddingService.cosineSimilarity(emb1, emb2);
      const simLow = embeddingService.cosineSimilarity(emb1, embDissimilar);

      expect(simHigh).toBeGreaterThan(0.7);
      expect(simHigh).toBeGreaterThan(simLow);
    });
  });

  // --------------------------------------------------------
  // 3. Document Ingestion & Semantic Search (pgvector)
  // --------------------------------------------------------
  describe('Document Ingestion & Semantic Search', () => {
    it('should upload, parse, chunk, and index a document via API', async () => {
      const fileContent = 'Technical Specification: High-performance caching using Redis 7 cluster.';
      const res = await request(app)
        .post('/api/v1/documents/upload')
        .set('Authorization', `Bearer ${DEMO_TOKEN}`)
        .set('X-Tenant-ID', DEMO_TENANT_ID)
        .field('workspaceId', DEMO_WORKSPACE_ID)
        .field('title', 'Redis Caching Architecture')
        .attach('file', Buffer.from(fileContent), 'redis_caching.txt');

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.document.title).toBe('Redis Caching Architecture');
      expect(res.body.data.chunksCount).toBeGreaterThan(0);
    });

    it('should perform semantic search and retrieve top matching document chunks with score', async () => {
      const res = await request(app)
        .post('/api/v1/documents/search')
        .set('Authorization', `Bearer ${DEMO_TOKEN}`)
        .set('X-Tenant-ID', DEMO_TENANT_ID)
        .send({ query: 'architecture and database specifications', limit: 3 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
      expect(res.body.data[0].score).toBeGreaterThan(0);
      expect(res.body.data[0].documentTitle).toBeDefined();
    });

    it('should prevent cross-tenant document search and access', async () => {
      // Search with a different unauthorized tenant ID -> rejected with 403 Forbidden
      const res = await request(app)
        .post('/api/v1/documents/search')
        .set('Authorization', `Bearer ${DEMO_TOKEN}`)
        .set('X-Tenant-ID', OTHER_TENANT_ID)
        .send({ query: 'architecture specification', limit: 5 });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });

  // --------------------------------------------------------
  // 4. AI Workspace Assistant Question Answering (Context-Aware)
  // --------------------------------------------------------
  describe('AI Workspace Assistant - Context & RAG Grounding', () => {
    it('Example 1: should answer "What is the current project status?" with live project telemetry', async () => {
      const res = await request(app)
        .post('/api/v1/agents/chat')
        .set('Authorization', `Bearer ${DEMO_TOKEN}`)
        .set('X-Tenant-ID', DEMO_TENANT_ID)
        .send({ message: 'What is the current project status?' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.answer).toBeDefined();
      expect(res.body.data.answer).toMatch(/CORE|Core Platform/i);
      expect(res.body.data.workspaceData.projects.length).toBeGreaterThan(0);
      expect(res.body.data.toolCalls.length).toBeGreaterThan(0);
    });

    it('Example 2: should answer "Which tasks are overdue?" identifying late tasks and deadlines', async () => {
      const res = await request(app)
        .post('/api/v1/agents/chat')
        .set('Authorization', `Bearer ${DEMO_TOKEN}`)
        .set('X-Tenant-ID', DEMO_TENANT_ID)
        .send({ message: 'Which tasks are overdue?' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.answer).toMatch(/overdue/i);
      expect(res.body.data.workspaceData.overdueTasks.length).toBeGreaterThan(0);
    });

    it('Example 3: should answer "Summarize the latest project documents." with citations', async () => {
      const res = await request(app)
        .post('/api/v1/agents/chat')
        .set('Authorization', `Bearer ${DEMO_TOKEN}`)
        .set('X-Tenant-ID', DEMO_TENANT_ID)
        .send({ message: 'Summarize the latest project documents.' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.answer).toBeDefined();
      expect(res.body.data.sources.length).toBeGreaterThan(0);
      expect(res.body.data.sources[0].documentTitle).toBeDefined();
    });

    it('Example 4: should answer "What is blocking the development team?" identifying active impediments', async () => {
      const res = await request(app)
        .post('/api/v1/agents/chat')
        .set('Authorization', `Bearer ${DEMO_TOKEN}`)
        .set('X-Tenant-ID', DEMO_TENANT_ID)
        .send({ message: 'What is blocking the development team?' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.answer).toMatch(/block|impediment|Redis|WebRTC/i);
      expect(res.body.data.workspaceData.blockedTasks.length).toBeGreaterThan(0);
    });

    it('Example 5: should answer "What happened in the last meeting?" with executive outcomes', async () => {
      const res = await request(app)
        .post('/api/v1/agents/chat')
        .set('Authorization', `Bearer ${DEMO_TOKEN}`)
        .set('X-Tenant-ID', DEMO_TENANT_ID)
        .send({ message: 'What happened in the last meeting?' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.answer).toMatch(/meeting|October|budget|Alice Walker/i);
    });
  });

  // --------------------------------------------------------
  // 5. Conversation History & Security Gates
  // --------------------------------------------------------
  describe('Conversation History & Security Authorization', () => {
    it('should list chat sessions and persist messages in thread', async () => {
      // 1. Create a session
      const createRes = await request(app)
        .post('/api/v1/agents/chat/sessions')
        .set('Authorization', `Bearer ${DEMO_TOKEN}`)
        .set('X-Tenant-ID', DEMO_TENANT_ID)
        .send({ title: 'Sprint Review Q4 Thread' });

      expect(createRes.status).toBe(201);
      const sessionId = createRes.body.data.id;

      // 2. Post a message to session
      const msgRes = await request(app)
        .post(`/api/v1/agents/chat/sessions/${sessionId}/messages`)
        .set('Authorization', `Bearer ${DEMO_TOKEN}`)
        .set('X-Tenant-ID', DEMO_TENANT_ID)
        .send({ message: 'What is our current task completion rate?' });

      expect(msgRes.status).toBe(200);
      expect(msgRes.body.data.sessionId).toBe(sessionId);

      // 3. Fetch session history
      const historyRes = await request(app)
        .get(`/api/v1/agents/chat/sessions/${sessionId}/messages`)
        .set('Authorization', `Bearer ${DEMO_TOKEN}`)
        .set('X-Tenant-ID', DEMO_TENANT_ID);

      expect(historyRes.status).toBe(200);
      expect(historyRes.body.data.length).toBeGreaterThanOrEqual(2); // user + agent
    });

    it('should reject unauthenticated chat requests with 401', async () => {
      const res = await request(app)
        .post('/api/v1/agents/chat')
        .send({ message: 'Hello AI' });

      expect(res.status).toBe(401);
    });

    it('should reject chat requests without tenant context with 400', async () => {
      const res = await request(app)
        .post('/api/v1/agents/chat')
        .set('Authorization', `Bearer ${DEMO_TOKEN}`)
        .send({ message: 'Hello AI' });

      expect(res.status).toBe(400);
    });
  });
});
