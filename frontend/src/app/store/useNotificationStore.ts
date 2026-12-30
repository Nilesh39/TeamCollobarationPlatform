import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { INITIAL_NOTIFICATIONS, FixtureNotification } from '../../lib/fixtures';
import { apiClient } from '../../lib/apiClient';

/**
 * Plays a pleasant web audio notification chime using the browser's native AudioContext.
 * Works without external media files or network assets.
 */
export function playNotificationChime() {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;

    const ctx = new AudioContextClass();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now);
    gain1.gain.setValueAtTime(0.12, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.35);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(880, now + 0.08);
    gain2.gain.setValueAtTime(0.15, now + 0.08);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.08);
    osc2.stop(now + 0.45);
  } catch {
    // AudioContext blocked before first user gesture
  }
}

function mapServerNotificationType(type?: string): FixtureNotification['type'] {
  const t = (type || '').toLowerCase();
  if (t === 'mention' || t === 'comment') return 'mention';
  if (t === 'agent' || t === 'ai') return 'agent';
  if (t === 'task' || t === 'project') return 'task';
  return 'system';
}

function formatRelativeTime(iso?: string): string {
  if (!iso) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(iso).toLocaleDateString();
}

interface NotificationStoreState {
  notifications: FixtureNotification[];
  unreadCount: number;
  isSyncing: boolean;
  isRealtimeConnected: boolean;
  setRealtimeConnected: (connected: boolean) => void;
  fetchNotifications: () => Promise<void>;
  addNotification: (
    notif: Omit<FixtureNotification, 'id' | 'timestamp' | 'isRead'> & { id?: string; playSound?: boolean }
  ) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearNotifications: () => void;
  triggerDemoNotification: () => Promise<void>;
}

export const useNotificationStore = create<NotificationStoreState>()(
  persist(
    (set, get) => ({
      notifications: INITIAL_NOTIFICATIONS,
      unreadCount: INITIAL_NOTIFICATIONS.filter((n) => !n.isRead).length,
      isSyncing: false,
      isRealtimeConnected: false,

      setRealtimeConnected: (connected: boolean) => {
        set({ isRealtimeConnected: connected });
      },

      fetchNotifications: async () => {
        set({ isSyncing: true });
        try {
          const res = await apiClient.get('/collaboration/notifications');
          const payload = res.data?.data;
          if (payload && Array.isArray(payload.notifications)) {
            const mapped: FixtureNotification[] = payload.notifications.map((n: any) => ({
              id: n.id,
              title: n.title,
              description: n.message || n.description || '',
              timestamp: formatRelativeTime(n.createdAt),
              type: mapServerNotificationType(n.type),
              isRead: Boolean(n.isRead)
            }));
            set({
              notifications: mapped,
              unreadCount:
                typeof payload.unreadCount === 'number'
                  ? payload.unreadCount
                  : mapped.filter((x) => !x.isRead).length
            });
          }
        } catch {
          // Retain cached notifications when backend is unavailable
        } finally {
          set({ isSyncing: false });
        }
      },

      addNotification: (item) => {
        const id = item.id || `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        // Deduplicate by ID when SSE + fetch overlap
        if (get().notifications.some((n) => n.id === id)) {
          return;
        }

        const newNotif: FixtureNotification = {
          id,
          title: item.title,
          description: item.description,
          timestamp: 'Just now',
          type: item.type || 'system',
          isRead: false
        };

        if (item.playSound !== false) {
          playNotificationChime();
        }

        set((state) => {
          const updated = [newNotif, ...state.notifications].slice(0, 100);
          return {
            notifications: updated,
            unreadCount: updated.filter((n) => !n.isRead).length
          };
        });
      },

      markAsRead: (id: string) => {
        set((state) => {
          const updated = state.notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n));
          return {
            notifications: updated,
            unreadCount: updated.filter((n) => !n.isRead).length
          };
        });
        apiClient.post(`/collaboration/notifications/${encodeURIComponent(id)}/read`).catch(() => {});
      },

      markAllAsRead: () => {
        set((state) => ({
          notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
          unreadCount: 0
        }));
        apiClient.post('/collaboration/notifications/read-all').catch(() => {});
      },

      clearNotifications: () => {
        set({
          notifications: [],
          unreadCount: 0
        });
        apiClient.delete('/collaboration/notifications').catch(() => {});
      },

      triggerDemoNotification: async () => {
        try {
          await apiClient.post('/realtime/trigger-test', {
            title: 'Real-Time Collaboration Check',
            message: 'SSE event stream delivered securely within your isolated tenant.',
            type: 'AGENT'
          });
          // SSE listener will ingest the event with chime; return early
          return;
        } catch {
          // Offline fallback
        }

        const demoEvents = [
          {
            title: 'Gemini Copilot Analyzed Sprint Velocity',
            description: 'AI model suggests reassigning 2 blocked tasks to balance team workload.',
            type: 'agent' as const
          },
          {
            title: 'Project Milestone Reached',
            description: 'Engineering Core completed Milestone 2: Multi-tenant RBAC & JWT.',
            type: 'task' as const
          },
          {
            title: 'Security Access Synchronized',
            description: 'Real-time SSE stream active with tenant isolation enabled.',
            type: 'system' as const
          }
        ];
        const selected = demoEvents[Math.floor(Math.random() * demoEvents.length)];
        get().addNotification(selected);
      }
    }),
    {
      name: 'ai_work_os_notifications',
      partialize: (state) => ({
        notifications: state.notifications,
        unreadCount: state.unreadCount
      })
    }
  )
);
