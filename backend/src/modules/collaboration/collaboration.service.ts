import crypto from 'crypto';
import { prisma } from '../../infrastructure/database/prisma';
import { realTimeBus, RealTimeEvents, RealTimePayload } from '../../infrastructure/realtime/realtime.emitter';
import { NotFoundError } from '../../core/errors/AppError';

export type NotificationType = 'MENTION' | 'TASK' | 'AGENT' | 'SYSTEM' | 'PROJECT' | 'COMMENT';

export interface NotificationItem {
  id: string;
  tenantId: string;
  userId?: string; // undefined means tenant-wide broadcast
  actorId?: string;
  title: string;
  message: string;
  type: NotificationType;
  entityType?: 'TASK' | 'PROJECT' | 'DOCUMENT' | 'COMMENT' | 'SYSTEM' | 'AGENT';
  entityId?: string;
  metadata?: Record<string, any>;
  isRead: boolean;
  readByUserIds: string[];
  createdAt: string;
}

export interface ActivityFeedItem {
  id: string;
  tenantId: string;
  projectId?: string;
  projectKey?: string;
  projectName?: string;
  taskId?: string;
  taskTitle?: string;
  actorId: string;
  actorName: string;
  action: string;
  summary: string;
  category: 'TASK' | 'COMMENT' | 'PROJECT' | 'DOCUMENT' | 'AI' | 'SYSTEM';
  details?: Record<string, any>;
  createdAt: string;
}

const DEFAULT_TENANT_ID = '00000000-0000-0000-0000-000000000001';
const MAX_NOTIFICATIONS_PER_TENANT = 200;
const MAX_ACTIVITIES_PER_TENANT = 300;

export class CollaborationService {
  private notifications: NotificationItem[] = [];
  private activities: ActivityFeedItem[] = [];
  private listenerAttached = false;

  constructor() {
    this.seedDefaults();
    this.attachRealtimeListeners();
  }

  private seedDefaults() {
    const now = Date.now();
    this.notifications = [
      {
        id: 'notif-seed-1',
        tenantId: DEFAULT_TENANT_ID,
        title: 'AI Sentinel Ready',
        message: 'Gemini 2.5 Flash RAG assistant is connected to your tenant knowledge base.',
        type: 'AGENT',
        entityType: 'AGENT',
        isRead: false,
        readByUserIds: [],
        createdAt: new Date(now - 1000 * 60 * 15).toISOString()
      },
      {
        id: 'notif-seed-2',
        tenantId: DEFAULT_TENANT_ID,
        title: 'Bob mentioned you in CORE-102',
        message: '@owner Please review the sliding JWT refresh token rotation tests before release.',
        type: 'MENTION',
        entityType: 'TASK',
        isRead: false,
        readByUserIds: [],
        createdAt: new Date(now - 1000 * 60 * 45).toISOString()
      },
      {
        id: 'notif-seed-3',
        tenantId: DEFAULT_TENANT_ID,
        title: 'Architecture Spec Indexed',
        message: 'architecture_specification_v2.pdf is indexed with 768d embeddings in pgvector.',
        type: 'SYSTEM',
        entityType: 'DOCUMENT',
        isRead: true,
        readByUserIds: ['00000000-0000-0000-0000-000000000003'],
        createdAt: new Date(now - 1000 * 60 * 120).toISOString()
      }
    ];

    this.activities = [
      {
        id: 'act-seed-1',
        tenantId: DEFAULT_TENANT_ID,
        projectKey: 'CORE',
        projectName: 'Core Platform Architecture',
        actorId: '00000000-0000-0000-0000-000000000003',
        actorName: 'Alice Walker',
        action: 'DOCUMENT_INDEXED',
        summary: 'Indexed architecture_specification_v2.pdf into pgvector RAG knowledge base.',
        category: 'DOCUMENT',
        createdAt: new Date(now - 1000 * 60 * 30).toISOString()
      },
      {
        id: 'act-seed-2',
        tenantId: DEFAULT_TENANT_ID,
        projectKey: 'CORE',
        projectName: 'Core Platform Architecture',
        actorId: '00000000-0000-0000-0000-000000000004',
        actorName: 'Bob Developer',
        action: 'TASK_COMMENT_ADDED',
        summary: 'Commented on CORE-102 requesting review of JWT token family replay guard.',
        category: 'COMMENT',
        createdAt: new Date(now - 1000 * 60 * 60).toISOString()
      }
    ];
  }

  /**
   * Automatically captures real-time bus events into tenant-scoped notifications and activity feed.
   */
  public attachRealtimeListeners() {
    if (this.listenerAttached) return;
    this.listenerAttached = true;

    realTimeBus.on(RealTimeEvents.NOTIFICATION, (payload: RealTimePayload) => {
      const data = payload.data || {};
      this.createNotification({
        id: data.id,
        tenantId: payload.tenantId,
        userId: data.userId,
        actorId: payload.actorId,
        title: data.title || 'Workspace Notification',
        message: data.message || data.description || 'New activity in your workspace.',
        type: this.normalizeType(data.type),
        entityType: data.entityType || 'SYSTEM',
        entityId: data.entityId || payload.taskId || payload.projectId,
        metadata: data
      });
    });

    realTimeBus.on(RealTimeEvents.TASK_CREATED, (payload: RealTimePayload) => {
      const title = payload.data?.title || 'New Task';
      this.recordActivity({
        tenantId: payload.tenantId,
        projectId: payload.projectId,
        taskId: payload.taskId,
        actorId: payload.actorId || 'system',
        actorName: payload.data?.actorName || 'Team Member',
        action: 'TASK_CREATED',
        summary: `Created task "${title}"`,
        category: 'TASK',
        details: payload.data
      });
    });

    realTimeBus.on(RealTimeEvents.TASK_MOVED, (payload: RealTimePayload) => {
      const status = payload.data?.status || payload.data?.toStatus || 'updated column';
      this.recordActivity({
        tenantId: payload.tenantId,
        projectId: payload.projectId,
        taskId: payload.taskId,
        actorId: payload.actorId || 'system',
        actorName: payload.data?.actorName || 'Team Member',
        action: 'TASK_MOVED',
        summary: payload.data?.message || `Moved task to ${status}`,
        category: 'TASK',
        details: payload.data
      });
    });

    realTimeBus.on(RealTimeEvents.TASK_COMMENT_ADDED, (payload: RealTimePayload) => {
      const content = String(payload.data?.content || payload.data?.comment?.content || '');
      const mentions = this.extractMentions(content);
      const actorName = payload.data?.actorName || payload.data?.comment?.user?.fullName || 'Team Member';

      this.recordActivity({
        tenantId: payload.tenantId,
        projectId: payload.projectId,
        taskId: payload.taskId,
        actorId: payload.actorId || 'system',
        actorName,
        action: 'TASK_COMMENT_ADDED',
        summary: `${actorName} commented: "${content.slice(0, 120)}${content.length > 120 ? '...' : ''}"`,
        category: 'COMMENT',
        details: { mentions, taskId: payload.taskId }
      });

      this.createNotification({
        tenantId: payload.tenantId,
        actorId: payload.actorId,
        title: mentions.length > 0 ? `${actorName} mentioned ${mentions.join(', ')}` : 'New Task Comment',
        message: content.slice(0, 200) || 'A new comment was added to a task.',
        type: mentions.length > 0 ? 'MENTION' : 'COMMENT',
        entityType: 'TASK',
        entityId: payload.taskId,
        metadata: { mentions, projectId: payload.projectId }
      });
    });

    realTimeBus.on(RealTimeEvents.PROJECT_CREATED, (payload: RealTimePayload) => {
      this.recordActivity({
        tenantId: payload.tenantId,
        projectId: payload.projectId,
        actorId: payload.actorId || 'system',
        actorName: payload.data?.actorName || 'Team Member',
        action: 'PROJECT_CREATED',
        summary: payload.data?.message || `Created project "${payload.data?.name || payload.data?.title || 'Project'}"`,
        category: 'PROJECT',
        details: payload.data
      });
    });

    realTimeBus.on(RealTimeEvents.DOCUMENT_INDEXED, (payload: RealTimePayload) => {
      this.recordActivity({
        tenantId: payload.tenantId,
        actorId: payload.actorId || 'system',
        actorName: payload.data?.actorName || 'Team Member',
        action: 'DOCUMENT_INDEXED',
        summary: `Indexed document "${payload.data?.title || 'Document'}" (${payload.data?.chunksCount || 0} vector chunks)`,
        category: 'DOCUMENT',
        details: payload.data
      });
    });
  }

  public extractMentions(text: string): string[] {
    const matches = text.match(/@[a-zA-Z0-9._-]+/g);
    if (!matches) return [];
    return Array.from(new Set(matches.map((m) => m.toLowerCase())));
  }

  private normalizeType(rawType?: string): NotificationType {
    const t = (rawType || '').toUpperCase();
    if (t === 'MENTION') return 'MENTION';
    if (t === 'AGENT' || t === 'AI') return 'AGENT';
    if (t === 'TASK') return 'TASK';
    if (t === 'PROJECT') return 'PROJECT';
    if (t === 'COMMENT') return 'COMMENT';
    return 'SYSTEM';
  }

  public createNotification(input: {
    id?: string;
    tenantId: string;
    userId?: string;
    actorId?: string;
    title: string;
    message: string;
    type?: NotificationType;
    entityType?: NotificationItem['entityType'];
    entityId?: string;
    metadata?: Record<string, any>;
  }): NotificationItem {
    // Prevent duplicate IDs when both emitting and listening
    if (input.id) {
      const existing = this.notifications.find((n) => n.id === input.id && n.tenantId === input.tenantId);
      if (existing) return existing;
    }

    const item: NotificationItem = {
      id: input.id || `notif-${crypto.randomUUID()}`,
      tenantId: input.tenantId,
      userId: input.userId,
      actorId: input.actorId,
      title: input.title,
      message: input.message,
      type: input.type || 'SYSTEM',
      entityType: input.entityType || 'SYSTEM',
      entityId: input.entityId,
      metadata: input.metadata,
      isRead: false,
      readByUserIds: [],
      createdAt: new Date().toISOString()
    };

    this.notifications.unshift(item);

    // Cap per-tenant memory footprint
    const tenantItems = this.notifications.filter((n) => n.tenantId === input.tenantId);
    if (tenantItems.length > MAX_NOTIFICATIONS_PER_TENANT) {
      const toRemove = new Set(tenantItems.slice(MAX_NOTIFICATIONS_PER_TENANT).map((n) => n.id));
      this.notifications = this.notifications.filter((n) => !toRemove.has(n.id));
    }

    return item;
  }

  public recordActivity(input: Omit<ActivityFeedItem, 'id' | 'createdAt'> & { id?: string }): ActivityFeedItem {
    const item: ActivityFeedItem = {
      id: input.id || `act-${crypto.randomUUID()}`,
      tenantId: input.tenantId,
      projectId: input.projectId,
      projectKey: input.projectKey,
      projectName: input.projectName,
      taskId: input.taskId,
      taskTitle: input.taskTitle,
      actorId: input.actorId,
      actorName: input.actorName,
      action: input.action,
      summary: input.summary,
      category: input.category,
      details: input.details,
      createdAt: new Date().toISOString()
    };

    this.activities.unshift(item);

    const tenantActivities = this.activities.filter((a) => a.tenantId === input.tenantId);
    if (tenantActivities.length > MAX_ACTIVITIES_PER_TENANT) {
      const toRemove = new Set(tenantActivities.slice(MAX_ACTIVITIES_PER_TENANT).map((a) => a.id));
      this.activities = this.activities.filter((a) => !toRemove.has(a.id));
    }

    return item;
  }

  public async getNotifications(
    tenantId: string,
    userId: string,
    options: { unreadOnly?: boolean; type?: string; limit?: number } = {}
  ) {
    const limit = Math.min(Math.max(Number(options.limit) || 50, 1), 100);

    let list = this.notifications
      .filter((n) => n.tenantId === tenantId && (!n.userId || n.userId === userId))
      .map((n) => ({
        ...n,
        isRead: n.isRead || n.readByUserIds.includes(userId)
      }));

    if (options.type && options.type.toUpperCase() !== 'ALL') {
      const filterType = options.type.toUpperCase();
      list = list.filter((n) => n.type === filterType);
    }

    const unreadCount = list.filter((n) => !n.isRead).length;

    if (options.unreadOnly) {
      list = list.filter((n) => !n.isRead);
    }

    return {
      notifications: list.slice(0, limit).map(({ readByUserIds, ...rest }) => rest),
      unreadCount,
      total: list.length
    };
  }

  public async markAsRead(tenantId: string, userId: string, notificationId: string) {
    const notif = this.notifications.find(
      (n) => n.id === notificationId && n.tenantId === tenantId && (!n.userId || n.userId === userId)
    );
    if (!notif) {
      throw new NotFoundError('Notification not found in this organization.');
    }

    if (!notif.readByUserIds.includes(userId)) {
      notif.readByUserIds.push(userId);
    }
    if (notif.userId === userId || !notif.userId) {
      notif.isRead = true;
    }

    const { readByUserIds, ...safe } = notif;
    return { ...safe, isRead: true };
  }

  public async markAllAsRead(tenantId: string, userId: string) {
    let updated = 0;
    for (const n of this.notifications) {
      if (n.tenantId === tenantId && (!n.userId || n.userId === userId)) {
        if (!n.isRead || !n.readByUserIds.includes(userId)) {
          if (!n.readByUserIds.includes(userId)) n.readByUserIds.push(userId);
          n.isRead = true;
          updated++;
        }
      }
    }
    return { updated };
  }

  public async clearNotifications(tenantId: string, userId: string) {
    const before = this.notifications.length;
    this.notifications = this.notifications.filter(
      (n) => !(n.tenantId === tenantId && (!n.userId || n.userId === userId))
    );
    return { cleared: before - this.notifications.length };
  }

  /**
   * Returns a unified tenant-scoped activity feed aggregating PostgreSQL
   * ProjectActivity & TaskActivity with live in-memory real-time events.
   */
  public async getActivityFeed(
    tenantId: string,
    options: { projectId?: string; taskId?: string; category?: string; limit?: number } = {}
  ): Promise<ActivityFeedItem[]> {
    const limit = Math.min(Math.max(Number(options.limit) || 50, 1), 100);
    const items: ActivityFeedItem[] = [];

    // 1. Live in-memory events (always tenant-isolated)
    items.push(...this.activities.filter((a) => a.tenantId === tenantId));

    // 2. Database ProjectActivity + TaskActivity when PostgreSQL is reachable
    try {
      const [projectActs, taskActs] = await Promise.all([
        prisma.projectActivity.findMany({
          where: {
            tenantId,
            ...(options.projectId && { projectId: options.projectId })
          },
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: {
            actor: { select: { id: true, fullName: true } },
            project: { select: { id: true, key: true, name: true } }
          }
        }),
        prisma.taskActivity.findMany({
          where: {
            task: {
              tenantId,
              ...(options.projectId && { projectId: options.projectId }),
              ...(options.taskId && { id: options.taskId })
            }
          },
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: {
            actor: { select: { id: true, fullName: true } },
            task: {
              select: {
                id: true,
                title: true,
                taskNumber: true,
                projectId: true,
                project: { select: { key: true, name: true } }
              }
            }
          }
        })
      ]);

      for (const pa of projectActs) {
        items.push({
          id: `db-proj-${pa.id}`,
          tenantId,
          projectId: pa.projectId,
          projectKey: pa.project?.key,
          projectName: pa.project?.name,
          actorId: pa.actorId,
          actorName: pa.actor?.fullName || 'Team Member',
          action: pa.action,
          summary: `${pa.actor?.fullName || 'Team Member'} performed ${pa.action.toLowerCase().replace(/_/g, ' ')} on ${pa.project?.name || 'project'}.`,
          category: 'PROJECT',
          details: (pa.details as Record<string, any>) || {},
          createdAt: pa.createdAt.toISOString()
        });
      }

      for (const ta of taskActs) {
        items.push({
          id: `db-task-${ta.id}`,
          tenantId,
          projectId: ta.task?.projectId,
          projectKey: ta.task?.project?.key,
          projectName: ta.task?.project?.name,
          taskId: ta.taskId,
          taskTitle: ta.task?.title,
          actorId: ta.actorId,
          actorName: ta.actor?.fullName || 'Team Member',
          action: ta.action,
          summary: `${ta.actor?.fullName || 'Team Member'} ${ta.action.toLowerCase().replace(/_/g, ' ')} on "${ta.task?.title || 'task'}".`,
          category: ta.action.includes('COMMENT') ? 'COMMENT' : 'TASK',
          details: (ta.changes as Record<string, any>) || {},
          createdAt: ta.createdAt.toISOString()
        });
      }
    } catch {
      // PostgreSQL offline — gracefully serve live in-memory events
    }

    // Filter and sort
    let filtered = items;
    if (options.projectId) {
      filtered = filtered.filter((i) => i.projectId === options.projectId);
    }
    if (options.taskId) {
      filtered = filtered.filter((i) => i.taskId === options.taskId);
    }
    if (options.category && options.category.toUpperCase() !== 'ALL') {
      const cat = options.category.toUpperCase();
      filtered = filtered.filter((i) => i.category === cat);
    }

    return filtered
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  }
}

export const collaborationService = new CollaborationService();
