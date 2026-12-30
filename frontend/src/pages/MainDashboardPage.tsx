import * as React from 'react';
import { useOutletContext, Link } from 'react-router-dom';
import {
  FolderKanban,
  CheckCircle2,
  Clock,
  TrendingUp,
  Bot,
  Layers,
  ArrowRight,
  Plus,
  Calendar
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { useAuthStore } from '../app/store/useAuthStore';
import { apiClient } from '../lib/apiClient';
import { toast } from '../components/ui/toast';

interface LiveProject {
  id: string;
  key: string;
  name: string;
  progress?: number;
  dueDate?: string | null;
  metrics?: {
    totalTasks?: number;
    doneTasks?: number;
  };
}

interface LiveTask {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueDate?: string | null;
  project?: { key?: string; name?: string };
}

export function MainDashboardPage() {
  const { onOpenNewTask } =
    useOutletContext<{ onOpenNewTask: () => void }>() || { onOpenNewTask: () => {} };
  const { user, activeTenant } = useAuthStore();

  const [projects, setProjects] = React.useState<LiveProject[]>([]);
  const [tasks, setTasks] = React.useState<LiveTask[]>([]);
  const [docsCount, setDocsCount] = React.useState(0);
  const [loading, setLoading] = React.useState(true);

  const loadDashboard = React.useCallback(async () => {
    if (!activeTenant?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [projRes, taskRes, docRes] = await Promise.allSettled([
        apiClient.get('/projects'),
        apiClient.get('/tasks'),
        apiClient.get('/documents')
      ]);

      if (projRes.status === 'fulfilled' && Array.isArray(projRes.value.data?.data)) {
        setProjects(projRes.value.data.data);
      } else {
        setProjects([]);
      }

      if (taskRes.status === 'fulfilled') {
        const taskPayload = taskRes.value.data?.data;
        const list = Array.isArray(taskPayload) ? taskPayload : taskPayload?.tasks || [];
        setTasks(list);
      } else {
        setTasks([]);
      }

      if (docRes.status === 'fulfilled' && Array.isArray(docRes.value.data?.data)) {
        setDocsCount(docRes.value.data.data.length);
      } else {
        setDocsCount(0);
      }
    } finally {
      setLoading(false);
    }
  }, [activeTenant?.id]);

  React.useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const firstName = (user?.fullName || 'there').split(' ')[0];
  const completedCount = tasks.filter(
    (t) => t.status === 'DONE' || t.status === 'COMPLETED'
  ).length;
  const blockedCount = tasks.filter((t) => t.status === 'BLOCKED').length;

  const handleToggleTask = async (task: LiveTask) => {
    const isDone = task.status === 'DONE' || task.status === 'COMPLETED';
    const nextStatus = isDone ? 'TODO' : 'COMPLETED';
    try {
      await apiClient.patch(`/tasks/${encodeURIComponent(task.id)}`, { status: nextStatus });
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t))
      );
      toast(
        isDone ? 'Task reopened' : 'Task completed',
        `"${task.title}" moved to ${isDone ? 'To Do' : 'Completed'}.`
      );
    } catch (err: any) {
      toast('Update failed', err?.response?.data?.detail || 'Could not update task.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/70">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Good to see you, {firstName}
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            {activeTenant?.name || 'No organization selected'} · Live workspace overview.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/app/ai-assistant">
            <Button variant="outline" size="sm" className="text-xs">
              <Bot className="w-3.5 h-3.5 mr-1.5" /> Ask Assistant
            </Button>
          </Link>
          <Button onClick={onOpenNewTask} size="sm" className="text-xs">
            <Plus className="w-3.5 h-3.5 mr-1" /> New Task
          </Button>
        </div>
      </div>

      {/* Live Metrics Band */}
      <div className="grid grid-cols-2 lg:grid-cols-4 rounded-xl border border-border/80 bg-card divide-y lg:divide-y-0 lg:divide-x divide-border/70 overflow-hidden">
        <div className="p-4 sm:p-5 space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Projects</span>
            <FolderKanban className="w-4 h-4 text-muted-foreground/70" />
          </div>
          <div className="text-2xl font-semibold text-foreground tracking-tight">
            {loading ? '—' : projects.length}
          </div>
          <div className="text-xs text-muted-foreground">Active in organization</div>
        </div>

        <div className="p-4 sm:p-5 space-y-1 border-l border-border/70 lg:border-l-0">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Tasks Completed</span>
            <TrendingUp className="w-4 h-4 text-muted-foreground/70" />
          </div>
          <div className="text-2xl font-semibold text-foreground tracking-tight">
            {loading ? '—' : `${completedCount}/${tasks.length}`}
          </div>
          <div className="text-xs text-muted-foreground">Live task status</div>
        </div>

        <div className="p-4 sm:p-5 space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Blocked Tasks</span>
            <Clock className="w-4 h-4 text-muted-foreground/70" />
          </div>
          <div className="text-2xl font-semibold text-foreground tracking-tight">
            {loading ? '—' : blockedCount}
          </div>
          <div className="text-xs text-muted-foreground">Needs attention</div>
        </div>

        <div className="p-4 sm:p-5 space-y-1 border-l border-border/70 lg:border-l-0">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Documents</span>
            <Layers className="w-4 h-4 text-muted-foreground/70" />
          </div>
          <div className="text-2xl font-semibold text-foreground tracking-tight">
            {loading ? '—' : docsCount}
          </div>
          <div className="text-xs text-muted-foreground">Indexed in RAG</div>
        </div>
      </div>

      {/* Bottom Live Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-border/60">
            <div>
              <CardTitle>Priority tasks</CardTitle>
              <CardDescription>Tap the circle to mark complete</CardDescription>
            </div>
            <Link
              to="/app/kanban"
              className="text-xs text-primary hover:underline font-medium flex items-center gap-1 whitespace-nowrap"
            >
              Board <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </CardHeader>
          <div className="divide-y divide-border/60">
            {loading ? (
              <div className="p-6 text-xs text-muted-foreground">Loading tasks...</div>
            ) : tasks.length === 0 ? (
              <div className="p-6 text-xs text-muted-foreground">
                No tasks yet. Create your first task to start tracking work.
              </div>
            ) : (
              tasks.slice(0, 6).map((task) => {
                const isDone = task.status === 'DONE' || task.status === 'COMPLETED';
                return (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 hover:bg-accent/40 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        onClick={() => handleToggleTask(task)}
                        aria-label={isDone ? 'Reopen task' : 'Complete task'}
                        className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 transition-all active:scale-90 cursor-pointer ${
                          isDone
                            ? 'bg-primary border-primary text-primary-foreground'
                            : 'border-border hover:border-primary'
                        }`}
                      >
                        {isDone && <CheckCircle2 className="w-3 h-3" />}
                      </button>
                      <div className="min-w-0">
                        <div
                          className={`text-xs font-medium truncate ${
                            isDone ? 'line-through text-muted-foreground' : 'text-foreground'
                          }`}
                        >
                          {task.title}
                        </div>
                        <div className="text-[11px] text-muted-foreground flex items-center gap-2 mt-0.5">
                          {task.project?.key && <span className="font-mono">{task.project.key}</span>}
                          {task.dueDate && (
                            <>
                              {task.project?.key && <span>·</span>}
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />{' '}
                                {new Date(task.dueDate).toLocaleDateString()}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <Badge
                      variant={
                        task.priority === 'URGENT'
                          ? 'destructive'
                          : task.priority === 'HIGH'
                          ? 'warning'
                          : 'outline'
                      }
                      className="text-[10px] shrink-0"
                    >
                      {task.priority}
                    </Badge>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-border/60">
            <div>
              <CardTitle>Active projects</CardTitle>
              <CardDescription>Progress across your organization</CardDescription>
            </div>
            <Link
              to="/app/projects"
              className="text-xs text-primary hover:underline font-medium flex items-center gap-1 whitespace-nowrap"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </CardHeader>
          <div className="divide-y divide-border/60">
            {loading ? (
              <div className="p-6 text-xs text-muted-foreground">Loading projects...</div>
            ) : projects.length === 0 ? (
              <div className="p-6 text-xs text-muted-foreground">
                No projects yet. Create one in Projects or generate a roadmap in AI Planner.
              </div>
            ) : (
              projects.slice(0, 5).map((project) => (
                <Link
                  key={project.id}
                  to={`/app/projects/${project.id}`}
                  className="block px-5 sm:px-6 py-4 space-y-2 hover:bg-accent/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[11px] font-semibold text-primary shrink-0">
                        {project.key}
                      </span>
                      <span className="text-xs font-medium text-foreground truncate">
                        {project.name}
                      </span>
                    </div>
                    <span className="text-xs font-mono font-medium text-foreground shrink-0">
                      {project.progress || 0}%
                    </span>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-500"
                      style={{ width: `${project.progress || 0}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>
                      {project.metrics?.doneTasks ?? 0} of {project.metrics?.totalTasks ?? 0} tasks done
                    </span>
                    {project.dueDate && (
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />{' '}
                        {new Date(project.dueDate).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </Link>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
