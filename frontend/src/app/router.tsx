import * as React from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { DashboardLayout } from '../components/layouts/DashboardLayout';
import { ProtectedRoute } from '../components/navigation/ProtectedRoute';
import { routeLoaders } from '../lib/routePrefetch';

// Route-level code splitting across public, auth, and workspace routes
const LandingPage = React.lazy(() => routeLoaders.landing().then((m) => ({ default: m.LandingPage })));
const LoginPage = React.lazy(() => routeLoaders.login().then((m) => ({ default: m.LoginPage })));
const SignupPage = React.lazy(() => routeLoaders.signup().then((m) => ({ default: m.SignupPage })));
const ForgotPasswordPage = React.lazy(() =>
  routeLoaders.forgotPassword().then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = React.lazy(() =>
  routeLoaders.resetPassword().then((m) => ({ default: m.ResetPasswordPage }))
);
const VerifyEmailPage = React.lazy(() =>
  routeLoaders.verifyEmail().then((m) => ({ default: m.VerifyEmailPage }))
);

const MainDashboardPage = React.lazy(() =>
  routeLoaders.dashboard().then((m) => ({ default: m.MainDashboardPage }))
);
const WorkspaceDashboardPage = React.lazy(() =>
  routeLoaders.workspace().then((m) => ({ default: m.WorkspaceDashboardPage }))
);
const ProjectsPage = React.lazy(() =>
  routeLoaders.projects().then((m) => ({ default: m.ProjectsPage }))
);
const ProjectDetailsPage = React.lazy(() =>
  routeLoaders.projectDetails().then((m) => ({ default: m.ProjectDetailsPage }))
);
const KanbanBoardPage = React.lazy(() =>
  routeLoaders.kanban().then((m) => ({ default: m.KanbanBoardPage }))
);
const CalendarPage = React.lazy(() =>
  routeLoaders.calendar().then((m) => ({ default: m.CalendarPage }))
);
const TeamMembersPage = React.lazy(() =>
  routeLoaders.team().then((m) => ({ default: m.TeamMembersPage }))
);
const AiAssistantPage = React.lazy(() =>
  routeLoaders.aiAssistant().then((m) => ({ default: m.AiAssistantPage }))
);
const AiProjectPlannerPage = React.lazy(() =>
  routeLoaders.aiPlanner().then((m) => ({ default: m.AiProjectPlannerPage }))
);
const DocumentsPage = React.lazy(() =>
  routeLoaders.documents().then((m) => ({ default: m.DocumentsPage }))
);
const MeetingsPage = React.lazy(() =>
  routeLoaders.meetings().then((m) => ({ default: m.MeetingsPage }))
);
const AnalyticsPage = React.lazy(() =>
  routeLoaders.analytics().then((m) => ({ default: m.AnalyticsPage }))
);
const NotificationsPage = React.lazy(() =>
  routeLoaders.notifications().then((m) => ({ default: m.NotificationsPage }))
);
const SettingsPage = React.lazy(() =>
  routeLoaders.settings().then((m) => ({ default: m.SettingsPage }))
);
const UserProfilePage = React.lazy(() =>
  routeLoaders.profile().then((m) => ({ default: m.UserProfilePage }))
);

function RouteFallback() {
  return (
    <div className="flex items-center justify-center min-h-[240px] text-xs text-muted-foreground">
      Loading...
    </div>
  );
}

const withSuspense = (element: React.ReactElement) => (
  <React.Suspense fallback={<RouteFallback />}>{element}</React.Suspense>
);

export const router = createBrowserRouter([
  { path: '/', element: withSuspense(<LandingPage />) },
  { path: '/login', element: withSuspense(<LoginPage />) },
  { path: '/signup', element: withSuspense(<SignupPage />) },
  { path: '/forgot-password', element: withSuspense(<ForgotPasswordPage />) },
  { path: '/reset-password', element: withSuspense(<ResetPasswordPage />) },
  { path: '/verify-email', element: withSuspense(<VerifyEmailPage />) },
  {
    path: '/app',
    element: (
      <ProtectedRoute>
        <DashboardLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: withSuspense(<MainDashboardPage />) },
      { path: 'workspace', element: withSuspense(<WorkspaceDashboardPage />) },
      { path: 'projects', element: withSuspense(<ProjectsPage />) },
      { path: 'projects/:id', element: withSuspense(<ProjectDetailsPage />) },
      { path: 'kanban', element: withSuspense(<KanbanBoardPage />) },
      { path: 'calendar', element: withSuspense(<CalendarPage />) },
      { path: 'team', element: withSuspense(<TeamMembersPage />) },
      { path: 'ai-assistant', element: withSuspense(<AiAssistantPage />) },
      { path: 'ai-planner', element: withSuspense(<AiProjectPlannerPage />) },
      { path: 'documents', element: withSuspense(<DocumentsPage />) },
      { path: 'meetings', element: withSuspense(<MeetingsPage />) },
      { path: 'analytics', element: withSuspense(<AnalyticsPage />) },
      { path: 'notifications', element: withSuspense(<NotificationsPage />) },
      { path: 'settings', element: withSuspense(<SettingsPage />) },
      { path: 'profile', element: withSuspense(<UserProfilePage />) }
    ]
  },
  { path: '*', element: <Navigate to="/" replace /> }
]);
