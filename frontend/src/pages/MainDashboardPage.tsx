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
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { InteractiveLineChart, InteractiveBarChart } from '../components/ui/charts';
import { useAuthStore } from '../app/store/useAuthStore';
import { INITIAL_PROJECTS, INITIAL_TASKS } from '../lib/fixtures';
import { toast } from '../components/ui/toast';

export function MainDashboardPage() {
  const { onOpenNewTask } =
    useOutletContext<{ onOpenNewTask: () => void }>() || { onOpenNewTask: () => {} };
  const { user, activeTenant } = useAuthStore();
  const [tasks, setTasks] = React.useState(INITIAL_TASKS);

  const velocityData = [
    { label: 'Oct 18', value: 12 },
    { label: 'Oct 20', value: 18 },
    { label: 'Oct 22', value: 15 },
    { label: 'Oct 24', value: 24 },
    { label: 'Oct 26', value: 22 },
    { label: 'Oct 28', value: 31 },
    { label: 'Oct 30', value: 28 },
    { label: 'Nov 01', value: 36 }
  ];

  const agentActivityData = [
    { label: 'Mon', value: 45 },
    { label: 'Tue', value: 68 },
    { label: 'Wed', value: 52 },
    { label: 'Thu', value: 89 },
    { label: 'Fri', value: 95 },
    { label: 'Sat', value: 30 },
    { label: 'Sun', value: 42 }
  ];

  const firstName = (user?.fullName || 'Alice').split(' ')[0];

  const handleToggleTask = (taskId: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === taskId) {
          const nextStatus = t.status === 'DONE' ? 'TODO' : 'DONE';
          toast(
            nextStatus === 'DONE' ? 'Task completed' : 'Task reopened',
            `"${t.title}" moved to ${nextStatus === 'DONE' ? 'Completed' : 'To Do'}.`
          );
          return { ...t, status: nextStatus };
        }
        return t;
      })
    );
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
            {activeTenant?.name || 'Acme Corporation'} · Here is what is moving today.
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

      {/* Key Metrics — Single flat horizontal band on desktop with hairline dividers */}
      <div className="grid grid-cols-2 lg:grid-cols-4 rounded-xl border border-border/80 bg-card divide-y lg:divide-y-0 lg:divide-x divide-border/70 overflow-hidden">
        <div className="p-4 sm:p-5 space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Active Projects</span>
            <FolderKanban className="w-4 h-4 text-muted-foreground/70" />
          </div>
          <div className="text-2xl font-semibold text-foreground tracking-tight">4</div>
          <div className="text-xs text-emerald-600 dark:text-emerald-400">78% on schedule</div>
        </div>

        <div className="p-4 sm:p-5 space-y-1 border-l border-border/70 lg:border-l-0">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Sprint Velocity</span>
            <TrendingUp className="w-4 h-4 text-muted-foreground/70" />
          </div>
          <div className="text-2xl font-semibold text-foreground tracking-tight">36 pts</div>
          <div className="text-xs text-muted-foreground">+24% vs last sprint</div>
        </div>

        <div className="p-4 sm:p-5 space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Assistant Runs</span>
            <Bot className="w-4 h-4 text-muted-foreground/70" />
          </div>
          <div className="text-2xl font-semibold text-foreground tracking-tight">421</div>
          <div className="text-xs text-muted-foreground">Gemini 2.5 Flash</div>
        </div>

        <div className="p-4 sm:p-5 space-y-1 border-l border-border/70 lg:border-l-0">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Indexed Chunks</span>
            <Layers className="w-4 h-4 text-muted-foreground/70" />
          </div>
          <div className="text-2xl font-semibold text-foreground tracking-tight">330</div>
          <div className="text-xs text-muted-foreground">pgvector 768d</div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between pb-3">
            <div>
              <CardTitle>Sprint velocity</CardTitle>
              <CardDescription>Story points delivered over the last two weeks</CardDescription>
            </div>
            <Badge variant="success">+18%</Badge>
          </CardHeader>
          <CardContent>
            <InteractiveLineChart data={velocityData} height={190} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Assistant activity</CardTitle>
            <CardDescription>Tool runs per day this week</CardDescription>
          </CardHeader>
          <CardContent>
            <InteractiveBarChart data={agentActivityData} height={190} />
          </CardContent>
        </Card>
      </div>

      {/* Bottom Lists — Flat rows separated by dividers (no nested cards) */}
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
            {tasks.slice(0, 5).map((task) => {
              const isDone = task.status === 'DONE';
              return (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 hover:bg-accent/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      onClick={() => handleToggleTask(task.id)}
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
                        <span className="font-mono">{task.projectKey}</span>
                        <span>·</span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {task.dueDate}
                        </span>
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
            })}
          </div>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-border/60">
            <div>
              <CardTitle>Active projects</CardTitle>
              <CardDescription>Milestone progress across workspaces</CardDescription>
            </div>
            <Link
              to="/app/projects"
              className="text-xs text-primary hover:underline font-medium flex items-center gap-1 whitespace-nowrap"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </CardHeader>
          <div className="divide-y divide-border/60">
            {INITIAL_PROJECTS.slice(0, 4).map((project) => (
              <div key={project.id} className="px-5 sm:px-6 py-4 space-y-2">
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
                    {project.progress}%
                  </span>
                </div>

                <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all duration-500"
                    style={{ width: `${project.progress}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>
                    {project.completedTasks} of {project.taskCount} tasks done
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> {project.dueDate}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
