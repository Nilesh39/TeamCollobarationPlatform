import { Request, Response, NextFunction } from 'express';
import { agentService } from './agent.service';
import { ragAssistantService } from './rag-assistant.service';
import { sendSuccess, sendCreated } from '../../utils/response.util';
import { BadRequestError } from '../../core/errors/AppError';

export class AgentController {
  async getAgents(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const agents = await agentService.getAgents(tenantId);
      sendSuccess(res, agents, 'AI Agents retrieved successfully.');
    } catch (error) {
      next(error);
    }
  }

  async getAgentById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const { id } = req.params;
      const agent = await agentService.getAgentById(tenantId, id);
      sendSuccess(res, agent, 'AI Agent details retrieved.');
    } catch (error) {
      next(error);
    }
  }

  async createAgent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const agent = await agentService.createAgent(tenantId, req.body);
      sendCreated(res, agent, 'AI Agent provisioned successfully.');
    } catch (error) {
      next(error);
    }
  }

  async updateAgent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const { id } = req.params;
      const updated = await agentService.updateAgent(tenantId, id, req.body);
      sendSuccess(res, updated, 'AI Agent updated successfully.');
    } catch (error) {
      next(error);
    }
  }

  async deleteAgent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const { id } = req.params;
      const result = await agentService.deleteAgent(tenantId, id);
      sendSuccess(res, result, 'AI Agent deleted successfully.');
    } catch (error) {
      next(error);
    }
  }

  // --------------------------------------------------------
  // AI WORKSPACE ASSISTANT & RAG CHAT
  // --------------------------------------------------------

  async chat(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const userId = req.user!.userId;
      const message = req.body.message || req.body.prompt;
      const sessionId = req.body.sessionId;
      const modelName = req.body.model || 'gemini-2.5-flash';

      if (!message || typeof message !== 'string') {
        throw new BadRequestError('Message prompt is required.');
      }

      const result = await ragAssistantService.processUserQuery(
        tenantId,
        userId,
        message,
        sessionId,
        modelName
      );

      sendSuccess(res, result, 'AI Assistant query completed.');
    } catch (error) {
      next(error);
    }
  }

  async listChatSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const userId = req.user!.userId;
      const sessions = await ragAssistantService.listUserSessions(tenantId, userId);
      sendSuccess(res, sessions, 'Chat sessions retrieved.');
    } catch (error) {
      next(error);
    }
  }

  async createChatSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const userId = req.user!.userId;
      const title = req.body.title;
      const session = await ragAssistantService.getOrCreateSession(tenantId, userId, undefined, title);
      sendCreated(res, session, 'Chat session initialized.');
    } catch (error) {
      next(error);
    }
  }

  async getSessionMessages(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const userId = req.user!.userId;
      const { sessionId } = req.params;
      const messages = await ragAssistantService.getSessionMessages(tenantId, userId, sessionId);
      sendSuccess(res, messages, 'Conversation history retrieved.');
    } catch (error) {
      next(error);
    }
  }

  async deleteChatSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const userId = req.user!.userId;
      const { sessionId } = req.params;
      const result = await ragAssistantService.deleteSession(tenantId, userId, sessionId);
      sendSuccess(res, result, 'Chat session deleted.');
    } catch (error) {
      next(error);
    }
  }

  async sendMessageToSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const userId = req.user!.userId;
      const { sessionId } = req.params;
      const message = req.body.message || req.body.content;
      const modelName = req.body.model || 'gemini-2.5-flash';

      if (!message || typeof message !== 'string') {
        throw new BadRequestError('Message content is required.');
      }

      const result = await ragAssistantService.processUserQuery(
        tenantId,
        userId,
        message,
        sessionId,
        modelName
      );

      sendSuccess(res, result, 'AI Assistant response synthesized.');
    } catch (error) {
      next(error);
    }
  }
}

export const agentController = new AgentController();
