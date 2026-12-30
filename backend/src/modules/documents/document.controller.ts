import { Request, Response, NextFunction } from 'express';
import { documentService } from './document.service';
import { sendSuccess, sendCreated } from '../../utils/response.util';
import { BadRequestError } from '../../core/errors/AppError';

export class DocumentController {
  async getDocuments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const workspaceId = req.query.workspaceId as string | undefined;
      const docs = await documentService.getDocuments(tenantId, workspaceId);
      sendSuccess(res, docs, 'Documents retrieved successfully.');
    } catch (error) {
      next(error);
    }
  }

  async getDocumentById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const { id } = req.params;
      const doc = await documentService.getDocumentById(tenantId, id);
      sendSuccess(res, doc, 'Document details retrieved.');
    } catch (error) {
      next(error);
    }
  }

  async uploadDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const userId = req.user!.userId;
      const workspaceId = req.body.workspaceId || '00000000-0000-0000-0000-000000000010';
      const customTitle = req.body.title as string | undefined;

      const file = req.file;
      if (!file) {
        throw new BadRequestError('No file uploaded. Please attach a PDF, DOCX, or text file.');
      }

      const result = await documentService.uploadAndIndexDocument(
        tenantId,
        userId,
        workspaceId,
        {
          buffer: file.buffer,
          originalname: file.originalname,
          mimetype: file.mimetype,
          size: file.size
        },
        customTitle
      );

      sendCreated(res, result, 'Document ingested and indexed into pgvector successfully.');
    } catch (error) {
      next(error);
    }
  }

  async searchChunks(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const query = (req.query.q as string) || (req.body.query as string) || '';
      const limit = Number(req.query.limit || req.body.limit) || 5;
      const workspaceId = (req.query.workspaceId as string) || req.body.workspaceId;

      if (!query.trim()) {
        throw new BadRequestError('Search query parameter "q" or "query" is required.');
      }

      const chunks = await documentService.searchSimilarChunks(tenantId, query, limit, workspaceId);
      sendSuccess(res, chunks, 'Semantic similarity search completed.');
    } catch (error) {
      next(error);
    }
  }

  async summarizeDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const { id } = req.params;
      const summary = await documentService.summarizeDocument(tenantId, id);
      sendSuccess(res, summary, 'Document intelligence summary generated.');
    } catch (error) {
      next(error);
    }
  }

  async deleteDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const { id } = req.params;
      const result = await documentService.deleteDocument(tenantId, id);
      sendSuccess(res, result, 'Document purged from knowledge base.');
    } catch (error) {
      next(error);
    }
  }
}

export const documentController = new DocumentController();
