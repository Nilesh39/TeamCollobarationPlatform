import { Router } from 'express';
import { agentController } from './agent.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireTenantContext } from '../../middlewares/tenant.middleware';
import { requireRole } from '../../middlewares/rbac.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { aiRateLimiter } from '../../middlewares/rate-limit.middleware';
import { TenantRole } from '../../core/constants/permissions';
import { createAgentSchema, updateAgentSchema } from './agent.validation';

const router = Router();

router.use(authenticate);
router.use(requireTenantContext());

// AI Workspace Assistant & RAG Chat Endpoints
router.post('/chat', aiRateLimiter, agentController.chat);
router.get('/chat/sessions', agentController.listChatSessions);
router.post('/chat/sessions', agentController.createChatSession);
router.get('/chat/sessions/:sessionId/messages', agentController.getSessionMessages);
router.post('/chat/sessions/:sessionId/messages', aiRateLimiter, agentController.sendMessageToSession);
router.delete('/chat/sessions/:sessionId', agentController.deleteChatSession);

// Agent Management Endpoints
router.get('/', agentController.getAgents);
router.get('/:id', agentController.getAgentById);

router.post(
  '/',
  requireRole([TenantRole.OWNER, TenantRole.ADMIN]),
  validate({ body: createAgentSchema }),
  agentController.createAgent
);

router.patch(
  '/:id',
  requireRole([TenantRole.OWNER, TenantRole.ADMIN]),
  validate({ body: updateAgentSchema }),
  agentController.updateAgent
);

router.delete(
  '/:id',
  requireRole([TenantRole.OWNER, TenantRole.ADMIN]),
  agentController.deleteAgent
);

export { router as agentRoutes };
