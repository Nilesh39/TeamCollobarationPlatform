import * as React from 'react';
import {
  CheckCheck,
  MessageSquare,
  Bot,
  CheckCircle2,
  ShieldAlert,
  Clock,
  Sparkles,
  Trash2,
  Activity,
  FileText,
  FolderKanban,
  RefreshCw,
  Wifi,
  WifiOff
} from 'lucide-react';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { toast } from '../components/ui/toast';
import { useNotificationStore } from '../app/store/useNotificationStore';
import { FixtureNotification } from '../lib/fixtures';
import { apiClient } from '../lib/apiClient';

interface ActivityFeedItem {
  id: string;
  actorName: string;
  action: string;
  summary: string;
  category: 'TASK' | 'COMMENT' | 'PROJECT' | 'DOCUMENT' | 'AI' | 'SYSTEM';
  projectKey?: string;
  projectName?: string;
  createdAt: string;
}

export function NotificationsPage() {
  const {
    notifications,
    unreadCount,
    isRealtimeConnected,
    markAsRead,
    markAllAsRead,
    clearNotifications,
    triggerDemoNotification,
    fetchNotifications
  } = useNotificationStore();

  const [view, setView] = React.useState<'NOTIFICATIONS' | 'ACTIVITY'>('NOTIFICATIONS');
  const [filter, setFilter] = React.useState<'ALL' | 'UNREAD' | 'MENTIONS' | 'AGENT'>('ALL');
  const [activityCategory, setActivityCategory] = React.useState<string>('ALL');
  const [activities, setActivities] = React.useState<ActivityFeedItem[]>([]);
  const [loadingActivity, setLoadingActivity] = React.useState(false);

  const loadActivityFeed = React.useCallback(async () => {
    setLoadingActivity(true);
    try {
      const params = activityCategory !== 'ALL' ? `?category=${encodeURIComponent(activityCategory)}` : '';
      const res = await apiClient.get(`/collaboration/activity${params}`);
      const items = res.data?.data;
      if (Array.isArray(items)) {
        setActivities(items);
      }
    } catch {
      setActivities([]);
    } finally {
      setLoadingActivity(false);
    }
  }, [activityCategory]);

  React.useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  React.useEffect(() => {
    if (view === 'ACTIVITY') {
      loadActivityFeed();
    }
  }, [view, loadActivityFeed]);

  const filteredNotifications = notifications.filter((n) => {
    if (filter === 'UNREAD') return !n.isRead;
    if (filter === 'MENTIONS') return n.type === 'mention';
    if (filter === 'AGENT') return n.type === 'agent';
    return true;
  });

  const handleMarkAllRead = () => {
    markAllAsRead();
    toast('Notifications Cleared', 'All alerts marked as read.', 'success');
  };

  const getIcon = (type: FixtureNotification['type']) => {
    switch (type) {
      case 'mention':
        return <MessageSquare className="w-4 h-4 text-blue-500" />;
      case 'agent':
        return <Bot className="w-4 h-4 text-purple-500" />;
      case 'task':
        return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
      case 'system':
        return <ShieldAlert className="w-4 h-4 text-amber-500" />;
    }
  };

  const getActivityIcon = (category: ActivityFeedItem['category']) => {
    switch (category) {
      case 'COMMENT':
        return <MessageSquare className="w-4 h-4 text-blue-500" />;
      case 'DOCUMENT':
        return <FileText className="w-4 h-4 text-cyan-500" />;
      case 'PROJECT':
        return <FolderKanban className="w-4 h-4 text-indigo-500" />;
      case 'AI':
        return <Bot className="w-4 h-4 text-purple-500" />;
      default:
        return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/80">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Notifications</h1>
            {unreadCount > 0 && <Badge variant="destructive">{unreadCount} unread</Badge>}
            <Badge variant={isRealtimeConnected ? 'success' : 'outline'} className="text-[10px] gap-1">
              {isRealtimeConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {isRealtimeConnected ? 'Live' : 'Reconnecting'}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Alerts, @mentions, and workspace activity.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="primary"
            size="sm"
            onClick={() => triggerDemoNotification()}
            className="text-xs cursor-pointer shadow-xs"
          >
            <Sparkles className="w-3.5 h-3.5 mr-1.5" /> Test Live Alert
          </Button>

          {view === 'NOTIFICATIONS' ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={handleMarkAllRead}
                disabled={unreadCount === 0}
                className="text-xs cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5 mr-1.5" /> Mark All Read
              </Button>
              {notifications.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearNotifications}
                  className="text-xs text-muted-foreground hover:text-destructive cursor-pointer"
                  title="Clear all notification history"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              )}
            </>
          ) : (
            <Button variant="outline" size="sm" onClick={loadActivityFeed} className="text-xs">
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loadingActivity ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          )}
        </div>
      </div>

      {/* Primary View Switcher */}
      <div className="flex items-center gap-2 border-b border-border/70 pb-3">
        <button
          onClick={() => setView('NOTIFICATIONS')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            view === 'NOTIFICATIONS'
              ? 'bg-primary text-primary-foreground shadow-xs'
              : 'bg-accent/40 text-muted-foreground hover:text-foreground'
          }`}
        >
          Notifications ({unreadCount})
        </button>
        <button
          onClick={() => setView('ACTIVITY')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
            view === 'ACTIVITY'
              ? 'bg-primary text-primary-foreground shadow-xs'
              : 'bg-accent/40 text-muted-foreground hover:text-foreground'
          }`}
        >
          <Activity className="w-3.5 h-3.5" /> Activity Feed
        </button>
      </div>

      {view === 'NOTIFICATIONS' ? (
        <>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {[
              { id: 'ALL', label: 'All Alerts' },
              { id: 'UNREAD', label: `Unread (${unreadCount})` },
              { id: 'MENTIONS', label: 'Mentions & Comments' },
              { id: 'AGENT', label: 'AI Agent Events' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-accent text-foreground font-semibold border border-border'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <Card className="divide-y divide-border/60 overflow-hidden">
            {filteredNotifications.map((notif) => (
              <div
                key={notif.id}
                onClick={() => markAsRead(notif.id)}
                className={`p-4 transition-colors cursor-pointer hover:bg-accent/40 active:bg-accent/60 ${
                  !notif.isRead ? 'bg-primary/[0.04]' : ''
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="h-8 w-8 rounded-lg bg-accent/60 flex items-center justify-center shrink-0 mt-0.5">
                      {getIcon(notif.type)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-foreground flex items-center gap-2">
                        <span className="break-words">{notif.title}</span>
                        {!notif.isRead && (
                          <span className="h-1.5 w-1.5 rounded-full bg-primary inline-block shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 break-words">{notif.description}</p>
                    </div>
                  </div>
                  <span className="text-[10px] text-muted-foreground whitespace-nowrap flex items-center gap-1 font-mono pl-11 sm:pl-0">
                    <Clock className="w-3 h-3" /> {notif.timestamp}
                  </span>
                </div>
              </div>
            ))}

            {filteredNotifications.length === 0 && (
              <div className="text-center py-12 text-xs text-muted-foreground">
                No notifications matching this filter.
              </div>
            )}
          </Card>
        </>
      ) : (
        <>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {['ALL', 'TASK', 'COMMENT', 'PROJECT', 'DOCUMENT', 'AI'].map((cat) => (
              <button
                key={cat}
                onClick={() => setActivityCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activityCategory === cat
                    ? 'bg-accent text-foreground font-semibold border border-border'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {cat === 'ALL' ? 'All Activity' : cat}
              </button>
            ))}
          </div>

          <Card className="divide-y divide-border/60 overflow-hidden">
            {loadingActivity && activities.length === 0 && (
              <div className="text-center py-12 text-xs text-muted-foreground animate-pulse">
                Loading activity feed...
              </div>
            )}

            {activities.map((item) => (
              <div key={item.id} className="p-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="h-8 w-8 rounded-lg bg-accent/60 flex items-center justify-center shrink-0 mt-0.5">
                      {getActivityIcon(item.category)}
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-foreground">{item.actorName}</span>
                        <Badge variant="outline" className="text-[10px] font-mono">
                          {item.action}
                        </Badge>
                        {item.projectKey && (
                          <Badge variant="outline" className="text-[10px] font-mono text-primary">
                            {item.projectKey}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground break-words">{item.summary}</p>
                    </div>
                  </div>
                  <span className="text-[10px] text-muted-foreground whitespace-nowrap font-mono flex items-center gap-1 pl-11 sm:pl-0">
                    <Clock className="w-3 h-3" />
                    {new Date(item.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>
            ))}

            {!loadingActivity && activities.length === 0 && (
              <div className="text-center py-12 text-xs text-muted-foreground">
                No activity recorded for this filter yet.
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
