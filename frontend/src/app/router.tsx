import * as React from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { LandingPage } from '../pages/LandingPage';
import { LoginPage } from '../pages/LoginPage';
import { SignupPage } from '../pages/SignupPage';
import { DashboardLayout } from '../components/layouts/DashboardLayout';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/ResetPasswordPage';
import { VerifyEmailPage } from '../pages/VerifyEmailPage';
import { ProtectedRoute } from '../components/navigation/ProtectedRoute';

// Route-level code splitting for fast initial load
const MainDashboardPage = React.lazy(() =>
  import('../pages/MainDashboardPage').then((m) => ({ default: m.MainDashboardPage }))
);
const WorkspaceDashboardPage = React.lazy(() =>
  import('../pages/WorkspaceDashboardPage').then((m) => ({ default: m.WorkspaceDashboardPage }))
);
const ProjectsPage = React.lazy(() =>
  import('../pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage }))
);
const ProjectDetailsPage = React.lazy(() =>
  import('../pages/ProjectDetailsPage').then((m) => ({ default: m.ProjectDetailsPage }))
);
const KanbanBoardPage = React.lazy(() =>
  import('../pages/KanbanBoardPage').then((m) => ({ default: m.KanbanBoardPage }))
);
const CalendarPage = React.lazy(() =>
  import('../pages/CalendarPage').then((m) => ({ default: m.CalendarPage }))
);
const TeamMembersPage = React.lazy(() =>
  import('../pages/TeamMembersPage').then((m) => ({ default: m.TeamMembersPage }))
);
const AiAssistantPage = React.lazy(() =>
  import('../pages/AiAssistantPage').then((m) => ({ default: m.AiAssistantPage }))
);
const AiProjectPlannerPage = React.lazy(() =>
  import('../pages/AiProjectPlannerPage').then((m) => ({ default: m.AiProjectPlannerPage }))
);
const DocumentsPage = React.lazy(() =>
  import('../pages/DocumentsPage').then((m) => ({ default: m.DocumentsPage }))
);
const MeetingsPage = React.lazy(() =>
  import('../pages/MeetingsPage').then((m) => ({ default: m.MeetingsPage }))
);
const AnalyticsPage = React.lazy(() =>
  import('../pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const NotificationsPage = React.lazy(() =>
  import('../pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const SettingsPage = React.lazy(() =>
  import('../pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const UserProfilePage = React.lazy(() =>
  import('../pages/UserProfilePage').then((m) => ({ default: m.UserProfilePage }))
);

function RouteFallback() {
  return (
    <div className="flex items-center justify-center min-h-[320px] text-xs text-muted-foreground animate-pulse">
      Loading workspace module...
    </div>
  );
}

const withSuspense = (element: React.ReactElement) => (
  <React.Suspense fallback={<RouteFallback />}>{element}</React.Suspense>
);

export const router = createBrowserRouter([
  { path: '/', element: <LandingPage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/signup', element: <SignupPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  { path: '/verify-email', element: <VerifyEmailPage /> },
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
