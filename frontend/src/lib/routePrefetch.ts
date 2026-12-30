type LoaderFn = () => Promise<unknown>;

export const routeLoaders = {
  landing: () => import('../pages/LandingPage'),
  login: () => import('../pages/LoginPage'),
  signup: () => import('../pages/SignupPage'),
  forgotPassword: () => import('../pages/ForgotPasswordPage'),
  resetPassword: () => import('../pages/ResetPasswordPage'),
  verifyEmail: () => import('../pages/VerifyEmailPage'),
  dashboard: () => import('../pages/MainDashboardPage'),
  workspace: () => import('../pages/WorkspaceDashboardPage'),
  projects: () => import('../pages/ProjectsPage'),
  projectDetails: () => import('../pages/ProjectDetailsPage'),
  kanban: () => import('../pages/KanbanBoardPage'),
  calendar: () => import('../pages/CalendarPage'),
  team: () => import('../pages/TeamMembersPage'),
  aiAssistant: () => import('../pages/AiAssistantPage'),
  aiPlanner: () => import('../pages/AiProjectPlannerPage'),
  documents: () => import('../pages/DocumentsPage'),
  meetings: () => import('../pages/MeetingsPage'),
  analytics: () => import('../pages/AnalyticsPage'),
  notifications: () => import('../pages/NotificationsPage'),
  settings: () => import('../pages/SettingsPage'),
  profile: () => import('../pages/UserProfilePage')
};

const pathToLoader: Record<string, LoaderFn> = {
  '/app': routeLoaders.dashboard,
  '/app/workspace': routeLoaders.workspace,
  '/app/projects': routeLoaders.projects,
  '/app/kanban': routeLoaders.kanban,
  '/app/calendar': routeLoaders.calendar,
  '/app/team': routeLoaders.team,
  '/app/ai-assistant': routeLoaders.aiAssistant,
  '/app/ai-planner': routeLoaders.aiPlanner,
  '/app/documents': routeLoaders.documents,
  '/app/meetings': routeLoaders.meetings,
  '/app/analytics': routeLoaders.analytics,
  '/app/notifications': routeLoaders.notifications,
  '/app/settings': routeLoaders.settings,
  '/app/profile': routeLoaders.profile
};

const prefetched = new Set<string>();

/**
 * Prefetches a route chunk once on hover/focus/touchStart for near-instant navigation.
 */
export function prefetchRoute(path: string): void {
  if (prefetched.has(path)) return;
  const loader = pathToLoader[path];
  if (!loader) return;
  prefetched.add(path);
  loader().catch(() => {
    prefetched.delete(path);
  });
}
