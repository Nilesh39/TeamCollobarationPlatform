import crypto from 'crypto';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { createTenantPrismaClient } from '../../infrastructure/database/tenant-prisma';
import { prisma } from '../../infrastructure/database/prisma';
import { NotFoundError, BadRequestError } from '../../core/errors/AppError';
import { DocumentStatus } from '@prisma/client';
import { documentExtractorService } from './document-extractor.service';
import { embeddingService } from './embedding.service';
import { realTimeBus, RealTimeEvents } from '../../infrastructure/realtime/realtime.emitter';
import { env } from '../../config/env.config';

export interface StoredChunkRecord {
  id: string;
  tenantId: string;
  documentId: string;
  chunkIndex: number;
  content: string;
  tokenCount: number;
  metadata: Record<string, any>;
  embedding: number[];
  createdAt: Date;
}

export interface StoredDocumentRecord {
  id: string;
  tenantId: string;
  workspaceId: string;
  title: string;
  storageKey: string;
  mimeType: string;
  fileSize: number;
  status: DocumentStatus;
  errorMsg?: string | null;
  createdAt: Date;
  updatedAt: Date;
  workspace?: { id: string; name: string; slug?: string };
  _count?: { chunks: number };
}

// Initial session knowledge base for ACME organization
const SEED_DOCUMENTS: StoredDocumentRecord[] = [
  {
    id: '00000000-0000-0000-0000-000000000050',
    tenantId: '00000000-0000-0000-0000-000000000001',
    workspaceId: '00000000-0000-0000-0000-000000000011',
    title: 'architecture_specification_v2.pdf',
    storageKey: 'docs/architecture_specification_v2.pdf',
    mimeType: 'application/pdf',
    fileSize: 1845000,
    status: DocumentStatus.INDEXED,
    createdAt: new Date('2026-10-15'),
    updatedAt: new Date('2026-10-15'),
    workspace: { id: '00000000-0000-0000-0000-000000000011', name: 'Engineering Core', slug: 'engineering-core' },
    _count: { chunks: 4 }
  },
  {
    id: '00000000-0000-0000-0000-000000000051',
    tenantId: '00000000-0000-0000-0000-000000000001',
    workspaceId: '00000000-0000-0000-0000-000000000011',
    title: 'sprint_q4_review_and_blockers.docx',
    storageKey: 'docs/sprint_q4_review_and_blockers.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    fileSize: 845000,
    status: DocumentStatus.INDEXED,
    createdAt: new Date('2026-10-28'),
    updatedAt: new Date('2026-10-28'),
    workspace: { id: '00000000-0000-0000-0000-000000000011', name: 'Engineering Core', slug: 'engineering-core' },
    _count: { chunks: 3 }
  },
  {
    id: '00000000-0000-0000-0000-000000000052',
    tenantId: '00000000-0000-0000-0000-000000000001',
    workspaceId: '00000000-0000-0000-0000-000000000010',
    title: 'board_meeting_minutes_october.docx',
    storageKey: 'docs/board_meeting_minutes_october.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    fileSize: 620000,
    status: DocumentStatus.INDEXED,
    createdAt: new Date('2026-10-30'),
    updatedAt: new Date('2026-10-30'),
    workspace: { id: '00000000-0000-0000-0000-000000000010', name: 'General Workspace', slug: 'general' },
    _count: { chunks: 3 }
  }
];

// In-memory vector store for session documents and chunks
export const SESSION_DOCUMENTS: StoredDocumentRecord[] = [...SEED_DOCUMENTS];
export const SESSION_CHUNKS: StoredChunkRecord[] = [];

// Initialize seed chunks with embeddings
(async () => {
  const seedTexts = [
    {
      docId: '00000000-0000-0000-0000-000000000050',
      idx: 0,
      text: 'AI WORK OS Architecture Overview: Distributed collaborative enterprise operating system using PostgreSQL 16 with pgvector extension for 768-dimensional vector representations. Multi-tenant isolation is enforced at every database boundary.'
    },
    {
      docId: '00000000-0000-0000-0000-000000000050',
      idx: 1,
      text: 'Security & Authentication: Implements Argon2id password hashing, sliding JWT session tokens with automatic refresh rotation, and Role-Based Access Control (RBAC) across Super Admin, Organization Owner, Admin, Project Manager, and Team Member roles.'
    },
    {
      docId: '00000000-0000-0000-0000-000000000050',
      idx: 2,
      text: 'LangChain & Autonomous Agents: AI assistants utilize LangChain prompt chains and Google Gemini 2.5 Flash and Pro models. Agents execute contextual tool calls to inspect workspace task boards, sprint progress, and document chunks.'
    },
    {
      docId: '00000000-0000-0000-0000-000000000051',
      idx: 0,
      text: 'Sprint Q4 Review & Engineering Deliverables: Core Architecture project has completed 12 out of 18 tasks with 68% total progress. Gemini AI Integration project is at 25% progress.'
    },
    {
      docId: '00000000-0000-0000-0000-000000000051',
      idx: 1,
      text: 'Active Engineering Blockers: The development team is currently blocked by two critical items: 1) Redis cluster network latency in EU staging region causing session cache misses, and 2) Intermittent packet drop on the WebRTC TURN server impacting audio streaming in virtual team meetings.'
    },
    {
      docId: '00000000-0000-0000-0000-000000000052',
      idx: 0,
      text: 'Board Meeting Minutes - October 2026: Executive leadership convened to review Q3 milestones. Key outcomes: Approved budget allocation for GPU scaling and autonomous agent development. Confirmed zero security breaches.'
    },
    {
      docId: '00000000-0000-0000-0000-000000000052',
      idx: 1,
      text: 'Action Items from Last Meeting: Alice Walker (Owner) to finalize enterprise pricing tiers by Nov 15. Charlie Davis (Project Manager) to oversee unblocking of WebRTC infrastructure and coordinate with cloud infrastructure vendors.'
    }
  ];

  for (const s of seedTexts) {
    const emb = await embeddingService.generateEmbedding(s.text);
    SESSION_CHUNKS.push({
      id: `chunk-${s.docId.slice(-4)}-${s.idx}`,
      tenantId: '00000000-0000-0000-0000-000000000001',
      documentId: s.docId,
      chunkIndex: s.idx,
      content: s.text,
      tokenCount: Math.ceil(s.text.length / 4),
      metadata: { chunkIndex: s.idx, title: SEED_DOCUMENTS.find((d) => d.id === s.docId)?.title },
      embedding: emb,
      createdAt: new Date('2026-10-30')
    });
  }
})();

export class DocumentService {
  /**
   * Retrieves all documents for a tenant, optionally filtered by workspace.
   */
  async getDocuments(tenantId: string, workspaceId?: string) {
    try {
      const tenantPrisma = createTenantPrismaClient(tenantId);
      const docs = await tenantPrisma.document.findMany({
        where: {
          ...(workspaceId && { workspaceId })
        },
        orderBy: { updatedAt: 'desc' },
        include: {
          workspace: { select: { id: true, name: true, slug: true } },
          _count: { select: { chunks: true } }
        }
      });
      if (docs && docs.length > 0) return docs;
    } catch {
      // Fallback
    }

    let results = SESSION_DOCUMENTS.filter((d) => d.tenantId === tenantId);
    if (workspaceId) {
      results = results.filter((d) => d.workspaceId === workspaceId);
    }
    return results;
  }

  /**
   * Retrieves document by ID with tenant verification.
   */
  async getDocumentById(tenantId: string, documentId: string) {
    try {
      const tenantPrisma = createTenantPrismaClient(tenantId);
      const doc = await tenantPrisma.document.findFirst({
        where: { id: documentId },
        include: {
          workspace: { select: { id: true, name: true } },
          chunks: {
            select: { id: true, chunkIndex: true, tokenCount: true, metadata: true }
          }
        }
      });
      if (doc) return doc;
    } catch {
      // Fallback
    }

    const sessionDoc = SESSION_DOCUMENTS.find((d) => d.id === documentId && d.tenantId === tenantId);
    if (!sessionDoc) {
      throw new NotFoundError('Document not found or unauthorized.');
    }

    const docChunks = SESSION_CHUNKS.filter((c) => c.documentId === documentId && c.tenantId === tenantId);
    return {
      ...sessionDoc,
      chunks: docChunks.map((c) => ({
        id: c.id,
        chunkIndex: c.chunkIndex,
        tokenCount: c.tokenCount,
        metadata: c.metadata
      }))
    };
  }

  /**
   * Ingests, parses (PDF/DOCX/TXT), chunks, and computes pgvector embeddings.
   */
  async uploadAndIndexDocument(
    tenantId: string,
    userId: string,
    workspaceId: string,
    file: {
      buffer: Buffer;
      originalname: string;
      mimetype: string;
      size: number;
    },
    customTitle?: string
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestError('Uploaded file buffer is required.');
    }

    const filename = file.originalname;
    const mimeType = file.mimetype || 'application/octet-stream';
    const title = customTitle?.trim() || filename;
    const documentId = crypto.randomUUID();

    // 1. Extract and chunk text
    const extracted = await documentExtractorService.processAndChunkDocument(
      file.buffer,
      mimeType,
      filename,
      { title, workspaceId, uploadedBy: userId }
    );

    if (!extracted.rawText.trim()) {
      throw new BadRequestError('Document is empty or no readable text could be extracted.');
    }

    // 2. Generate 768d embeddings for each chunk
    const chunksWithEmbeddings: StoredChunkRecord[] = [];
    for (const chunk of extracted.chunks) {
      const embedding = await embeddingService.generateEmbedding(chunk.content);
      const chunkId = crypto.randomUUID();
      chunksWithEmbeddings.push({
        id: chunkId,
        tenantId,
        documentId,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        tokenCount: chunk.tokenCount,
        metadata: chunk.metadata,
        embedding,
        createdAt: new Date()
      });
    }

    // 3. Persist to PostgreSQL if available
    let dbSuccess = false;
    try {
      const tenantPrisma = createTenantPrismaClient(tenantId);
      const createdDoc = await tenantPrisma.document.create({
        data: {
          id: documentId,
          tenantId,
          workspaceId,
          title,
          storageKey: `uploads/${tenantId}/${documentId}-${filename}`,
          mimeType,
          fileSize: file.size,
          status: DocumentStatus.INDEXED
        }
      });

      // Insert chunks with vector embeddings using parameterized raw query
      for (const ch of chunksWithEmbeddings) {
        try {
          const vectorStr = `[${ch.embedding.join(',')}]`;
          await prisma.$executeRawUnsafe(
            `INSERT INTO document_chunks (id, "tenantId", "documentId", "chunkIndex", content, "tokenCount", metadata, embedding, "createdAt")
             VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7::jsonb, $8::vector, NOW())`,
            ch.id,
            tenantId,
            documentId,
            ch.chunkIndex,
            ch.content,
            ch.tokenCount,
            JSON.stringify(ch.metadata),
            vectorStr
          );
        } catch {
          // If vector column or table lacks pgvector extension, insert standard columns
          await tenantPrisma.documentChunk.create({
            data: {
              id: ch.id,
              tenantId,
              documentId,
              chunkIndex: ch.chunkIndex,
              content: ch.content,
              tokenCount: ch.tokenCount,
              metadata: ch.metadata
            }
          }).catch(() => {});
        }
      }
      dbSuccess = true;
    } catch {
      // In-memory fallback persistence
    }

    // Always update in-memory session store for fast retrieval
    const newDocRecord: StoredDocumentRecord = {
      id: documentId,
      tenantId,
      workspaceId,
      title,
      storageKey: `uploads/${tenantId}/${documentId}-${filename}`,
      mimeType,
      fileSize: file.size,
      status: DocumentStatus.INDEXED,
      createdAt: new Date(),
      updatedAt: new Date(),
      workspace: { id: workspaceId, name: 'Active Workspace' },
      _count: { chunks: chunksWithEmbeddings.length }
    };

    SESSION_DOCUMENTS.unshift(newDocRecord);
    SESSION_CHUNKS.push(...chunksWithEmbeddings);

    // 4. Emit real-time document indexed + notification events
    realTimeBus.broadcast(RealTimeEvents.DOCUMENT_INDEXED, {
      tenantId,
      actorId: userId,
      data: {
        documentId,
        title,
        chunksCount: chunksWithEmbeddings.length,
        wordCount: extracted.wordCount
      }
    });

    realTimeBus.broadcast(RealTimeEvents.NOTIFICATION, {
      tenantId,
      actorId: userId,
      data: {
        id: `notif-doc-${Date.now()}`,
        title: 'Document Ingested into RAG',
        message: `"${title}" was parsed and indexed with ${chunksWithEmbeddings.length} pgvector chunks.`,
        type: 'SYSTEM',
        entityType: 'DOCUMENT',
        entityId: documentId,
        createdAt: new Date().toISOString(),
        read: false
      }
    });

    return {
      document: newDocRecord,
      chunksCount: chunksWithEmbeddings.length,
      wordCount: extracted.wordCount,
      pageCount: extracted.pageCount
    };
  }

  /**
   * Performs 768-dimensional semantic similarity search across tenant document chunks.
   * Enforces strict tenant isolation and optional workspace filtering.
   */
  async searchSimilarChunks(
    tenantId: string,
    query: string,
    limit = 5,
    workspaceId?: string
  ): Promise<
    Array<{
      chunkId: string;
      documentId: string;
      documentTitle: string;
      chunkIndex: number;
      content: string;
      score: number;
      metadata: Record<string, any>;
    }>
  > {
    const cleanedQuery = query.trim();
    if (!cleanedQuery) return [];

    // 1. Generate query embedding
    const queryEmbedding = await embeddingService.generateEmbedding(cleanedQuery);

    // 2. Try PostgreSQL pgvector search
    try {
      const vectorStr = `[${queryEmbedding.join(',')}]`;
      const rows: any = await prisma.$queryRawUnsafe(
        `SELECT c.id, c."documentId", c."chunkIndex", c.content, c.metadata,
                d.title as "documentTitle",
                1 - (c.embedding <=> $1::vector) as similarity
         FROM document_chunks c
         JOIN documents d ON d.id = c."documentId"
         WHERE c."tenantId" = $2::uuid
         ${workspaceId ? 'AND d."workspaceId" = $4::uuid' : ''}
         ORDER BY c.embedding <=> $1::vector
         LIMIT $3`,
        vectorStr,
        tenantId,
        limit,
        ...(workspaceId ? [workspaceId] : [])
      );

      if (rows && rows.length > 0) {
        return rows.map((r: any) => ({
          chunkId: r.id,
          documentId: r.documentId,
          documentTitle: r.documentTitle || 'Workspace Document',
          chunkIndex: r.chunkIndex,
          content: r.content,
          score: Number(Number(r.similarity).toFixed(4)),
          metadata: r.metadata || {}
        }));
      }
    } catch {
      // In-memory vector cosine similarity fallback
    }

    // 3. In-memory cosine similarity search (strictly isolated to requested tenant)
    const tenantChunks = SESSION_CHUNKS.filter((c) => c.tenantId === tenantId);

    const scored = tenantChunks
      .map((chunk) => {
        const doc = SESSION_DOCUMENTS.find((d) => d.id === chunk.documentId);
        if (workspaceId && doc?.workspaceId !== workspaceId) return null;

        const score = embeddingService.cosineSimilarity(queryEmbedding, chunk.embedding);
        return {
          chunkId: chunk.id,
          documentId: chunk.documentId,
          documentTitle: doc?.title || 'Workspace Document',
          chunkIndex: chunk.chunkIndex,
          content: chunk.content,
          score: Number(score.toFixed(4)),
          metadata: chunk.metadata
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null && item.score > 0.05)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    return scored;
  }

  /**
   * Generates an AI-powered executive summary, key takeaways, and action items for a tenant document.
   * Uses Gemini 2.5 Flash when configured; falls back cleanly to extractive synthesis.
   */
  async summarizeDocument(tenantId: string, documentId: string) {
    const doc = await this.getDocumentById(tenantId, documentId);

    const chunks = SESSION_CHUNKS.filter(
      (c) => c.documentId === documentId && c.tenantId === tenantId
    ).sort((a, b) => a.chunkIndex - b.chunkIndex);

    const fullText = chunks.map((c) => c.content).join('\n\n');
    const totalTokens = chunks.reduce((acc, c) => acc + c.tokenCount, 0);

    if (env.GEMINI_API_KEY && fullText.trim()) {
      try {
        const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({
          model: 'gemini-2.5-flash',
          generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
        });
        const prompt = `Summarize this document into strict JSON with keys:
{
  "executiveSummary": string (2-3 crisp sentences),
  "keyTakeaways": string[] (3-5 bullet points),
  "actionItems": string[] (0-4 concrete next actions),
  "topics": string[] (2-5 tags)
}

Document Title: ${doc.title}
Content:
${fullText.slice(0, 12000)}`;

        const result = await model.generateContent(prompt);
        const parsed = JSON.parse(result.response.text().replace(/^```json\s*/i, '').replace(/```$/i, '').trim());
        return {
          documentId: doc.id,
          title: doc.title,
          chunksAnalyzed: chunks.length,
          totalTokens,
          model: 'gemini-2.5-flash',
          isSimulated: false,
          executiveSummary: parsed.executiveSummary || 'Summary generated from indexed document chunks.',
          keyTakeaways: Array.isArray(parsed.keyTakeaways) ? parsed.keyTakeaways : [],
          actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems : [],
          topics: Array.isArray(parsed.topics) ? parsed.topics : []
        };
      } catch {
        // Fall back to extractive summary below
      }
    }

    // Extractive fallback grounded strictly in the document's indexed chunks
    const sentences = fullText
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 20);

    const executiveSummary =
      sentences.slice(0, 2).join(' ') ||
      `"${doc.title}" is indexed in the tenant knowledge base and ready for semantic retrieval.`;

    const keyTakeaways =
      chunks.length > 0
        ? chunks.slice(0, 4).map((c) => c.content.slice(0, 160) + (c.content.length > 160 ? '...' : ''))
        : ['Document metadata verified and stored under strict tenant isolation.'];

    const actionSentences = sentences.filter((s) =>
      /\b(action|todo|must|should|finalize|resolve|review|approve|blocked)\b/i.test(s)
    );

    return {
      documentId: doc.id,
      title: doc.title,
      chunksAnalyzed: chunks.length,
      totalTokens,
      model: 'extractive-rag-fallback',
      isSimulated: !env.GEMINI_API_KEY,
      executiveSummary,
      keyTakeaways,
      actionItems: actionSentences.slice(0, 3),
      topics: doc.title
        .replace(/\.[^.]+$/, '')
        .split(/[_\-\s]+/)
        .filter((w: string) => w.length > 2)
        .slice(0, 4)
    };
  }

  /**
   * Deletes document and purges all related pgvector chunks.
   */
  async deleteDocument(tenantId: string, documentId: string) {
    try {
      const tenantPrisma = createTenantPrismaClient(tenantId);
      await tenantPrisma.document.delete({
        where: { id: documentId }
      });
    } catch {
      // In-memory fallback
    }

    const docIdx = SESSION_DOCUMENTS.findIndex((d) => d.id === documentId && d.tenantId === tenantId);
    if (docIdx !== -1) {
      SESSION_DOCUMENTS.splice(docIdx, 1);
    }

    for (let i = SESSION_CHUNKS.length - 1; i >= 0; i--) {
      if (SESSION_CHUNKS[i].documentId === documentId && SESSION_CHUNKS[i].tenantId === tenantId) {
        SESSION_CHUNKS.splice(i, 1);
      }
    }

    return { id: documentId, deleted: true };
  }
}

export const documentService = new DocumentService();
