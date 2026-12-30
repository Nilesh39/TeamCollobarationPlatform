import { Router } from 'express';
import { collaborationController } from './collaboration.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireTenantContext } from '../../middlewares/tenant.middleware';

const router = Router();

router.use(authenticate);
router.use(requireTenantContext());

// Notifications CRUD
router.get('/notifications', (req, res, next) => collaborationController.getNotifications(req, res, next));
router.post('/notifications/:id/read', (req, res, next) => collaborationController.markAsRead(req, res, next));
router.post('/notifications/read-all', (req, res, next) => collaborationController.markAllAsRead(req, res, next));
router.delete('/notifications', (req, res, next) => collaborationController.clearNotifications(req, res, next));

// Unified Workspace Activity Feed
router.get('/activity', (req, res, next) => collaborationController.getActivityFeed(req, res, next));

export { router as collaborationRoutes };
