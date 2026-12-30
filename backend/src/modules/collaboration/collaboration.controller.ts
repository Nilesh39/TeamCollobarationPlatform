import { Request, Response, NextFunction } from 'express';
import { collaborationService } from './collaboration.service';
import { sendSuccess } from '../../utils/response.util';

export class CollaborationController {
  async getNotifications(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const userId = req.user!.userId;
      const unreadOnly = req.query.unreadOnly === 'true';
      const type = req.query.type as string | undefined;
      const limit = req.query.limit ? Number(req.query.limit) : 50;

      const data = await collaborationService.getNotifications(tenantId, userId, {
        unreadOnly,
        type,
        limit
      });

      sendSuccess(res, data, 'Notifications retrieved successfully.');
    } catch (error) {
      next(error);
    }
  }

  async markAsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const userId = req.user!.userId;
      const { id } = req.params;

      const updated = await collaborationService.markAsRead(tenantId, userId, id);
      sendSuccess(res, updated, 'Notification marked as read.');
    } catch (error) {
      next(error);
    }
  }

  async markAllAsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const userId = req.user!.userId;

      const result = await collaborationService.markAllAsRead(tenantId, userId);
      sendSuccess(res, result, 'All notifications marked as read.');
    } catch (error) {
      next(error);
    }
  }

  async clearNotifications(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const userId = req.user!.userId;

      const result = await collaborationService.clearNotifications(tenantId, userId);
      sendSuccess(res, result, 'Notifications cleared.');
    } catch (error) {
      next(error);
    }
  }

  async getActivityFeed(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tenantId = req.tenantContext!.tenantId;
      const projectId = req.query.projectId as string | undefined;
      const taskId = req.query.taskId as string | undefined;
      const category = req.query.category as string | undefined;
      const limit = req.query.limit ? Number(req.query.limit) : 50;

      const feed = await collaborationService.getActivityFeed(tenantId, {
        projectId,
        taskId,
        category,
        limit
      });

      sendSuccess(res, feed, 'Activity feed retrieved successfully.');
    } catch (error) {
      next(error);
    }
  }
}

export const collaborationController = new CollaborationController();
