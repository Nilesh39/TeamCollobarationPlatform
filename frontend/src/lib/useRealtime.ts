import * as React from 'react';
import { useAuthStore } from '../app/store/useAuthStore';
import { useNotificationStore } from '../app/store/useNotificationStore';
import { toast } from '../components/ui/toast';

const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

export function useRealtime() {
  const { activeTenant, accessToken } = useAuthStore();
  const { addNotification, fetchNotifications, setRealtimeConnected } = useNotificationStore();
  const [isConnected, setIsConnected] = React.useState(false);

  React.useEffect(() => {
    if (!accessToken) {
      setIsConnected(false);
      setRealtimeConnected(false);
      return;
    }

    // Sync persisted notifications from backend on mount / tenant switch
    fetchNotifications();

    const tenantId = activeTenant?.id || '00000000-0000-0000-0000-000000000001';
    const streamUrl = `${API_BASE}/realtime/stream?tenantId=${encodeURIComponent(
      tenantId
    )}&token=${encodeURIComponent(accessToken)}`;

    let eventSource: EventSource | null = null;
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const markConnected = (connected: boolean) => {
      if (disposed) return;
      setIsConnected(connected);
      setRealtimeConnected(connected);
    };

    function connect() {
      if (disposed) return;
      try {
        eventSource = new EventSource(streamUrl);

        eventSource.onopen = () => markConnected(true);
        eventSource.addEventListener('connected', () => markConnected(true));

        eventSource.addEventListener('notification', (e) => {
          try {
            const parsed = JSON.parse(e.data);
            const payload = parsed.data || parsed;
            addNotification({
              id: payload.id,
              title: payload.title || 'Team Notification',
              description: payload.message || payload.description || 'New collaborative activity',
              type: (payload.type?.toLowerCase() as any) || 'system'
            });
            toast(payload.title || 'Notification', payload.message || payload.description || '', 'info');
          } catch {
            // ignore parse error
          }
        });

        eventSource.addEventListener('project:created', (e) => {
          try {
            const parsed = JSON.parse(e.data);
            const payload = parsed.data || parsed;
            addNotification({
              title: payload.title || 'Project Created',
              description: payload.message || 'A new project was provisioned in your workspace.',
              type: 'task'
            });
            toast(payload.title || 'Project Created', payload.message || '', 'success');
          } catch {
            // ignore
          }
        });

        eventSource.addEventListener('task:created', (e) => {
          try {
            const parsed = JSON.parse(e.data);
            const payload = parsed.data || parsed;
            addNotification({
              title: payload.title || 'Task Created',
              description: payload.message || 'A new task was created in your project.',
              type: 'task'
            });
            toast(payload.title || 'Task Created', payload.message || '', 'info');
          } catch {
            // ignore
          }
        });

        eventSource.addEventListener('task:moved', (e) => {
          try {
            const parsed = JSON.parse(e.data);
            const payload = parsed.data || parsed;
            addNotification({
              title: 'Task Status Updated',
              description: payload.message || 'A task was moved on the Kanban board.',
              type: 'task'
            });
            toast('Kanban Synchronized', payload.message || 'Task status updated live.', 'info');
          } catch {
            // ignore
          }
        });

        eventSource.addEventListener('task:comment_added', (e) => {
          try {
            const parsed = JSON.parse(e.data);
            const payload = parsed.data || parsed;
            const content = payload.content || payload.comment?.content || 'New comment added to a task.';
            const hasMention = /@[a-zA-Z0-9._-]+/.test(content);
            addNotification({
              title: hasMention ? 'You were mentioned in a comment' : 'New Task Comment',
              description: content,
              type: 'mention'
            });
            toast(hasMention ? 'Mention Alert' : 'New Comment', content, 'info');
          } catch {
            // ignore
          }
        });

        eventSource.addEventListener('document:indexed', (e) => {
          try {
            const parsed = JSON.parse(e.data);
            const payload = parsed.data || parsed;
            toast(
              'RAG Document Indexed',
              `"${payload.title || 'Document'}" indexed with ${payload.chunksCount || 0} chunks.`,
              'success'
            );
          } catch {
            // ignore
          }
        });

        eventSource.onerror = () => {
          markConnected(false);
          if (eventSource) {
            eventSource.close();
            eventSource = null;
          }
          if (!disposed) {
            reconnectTimeout = setTimeout(connect, 5000);
          }
        };
      } catch {
        markConnected(false);
      }
    }

    connect();

    return () => {
      disposed = true;
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (eventSource) {
        eventSource.close();
      }
      setRealtimeConnected(false);
    };
  }, [activeTenant?.id, accessToken, addNotification, fetchNotifications, setRealtimeConnected]);

  return { isConnected };
}
