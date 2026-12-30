import * as React from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  KanbanSquare,
  Bot,
  Bell
} from 'lucide-react';
import { AppSidebar } from '../navigation/AppSidebar';
import { AppHeader } from '../navigation/AppHeader';
import { CommandPalette } from '../navigation/CommandPalette';
import { CreateTaskModal } from '../modals/CreateTaskModal';
import { ToastContainer } from '../ui/toast';
import { useRealtime } from '../../lib/useRealtime';
import { useNotificationStore } from '../../app/store/useNotificationStore';
import { cn } from '../../lib/utils';

const MOBILE_TABS = [
  { name: 'Home', href: '/app', icon: LayoutDashboard, exact: true },
  { name: 'Projects', href: '/app/projects', icon: FolderKanban },
  { name: 'Kanban', href: '/app/kanban', icon: KanbanSquare },
  { name: 'AI Chat', href: '/app/ai-assistant', icon: Bot },
  { name: 'Alerts', href: '/app/notifications', icon: Bell, showBadge: true }
];

export function DashboardLayout() {
  useRealtime();
  const location = useLocation();
  const { unreadCount } = useNotificationStore();
  const [isCollapsed, setIsCollapsed] = React.useState(false);
  const [isMobileOpen, setIsMobileOpen] = React.useState(false);
  const [isSearchOpen, setIsSearchOpen] = React.useState(false);
  const [isNewTaskOpen, setIsNewTaskOpen] = React.useState(false);

  return (
    <div className="min-h-[100dvh] flex bg-background text-foreground selection:bg-primary selection:text-primary-foreground">
      {/* Sidebar */}
      <AppSidebar
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed(!isCollapsed)}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
        onOpenQuickTask={() => setIsNewTaskOpen(true)}
      />

      {/* Main View Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <AppHeader
          onOpenMobileMenu={() => setIsMobileOpen(true)}
          onOpenSearch={() => setIsSearchOpen(true)}
        />

        <main className="flex-1 p-3 pb-24 sm:p-6 md:pb-6 lg:p-8 xl:p-10 overflow-y-auto w-full max-w-[1920px] mx-auto">
          <Outlet context={{ onOpenNewTask: () => setIsNewTaskOpen(true) }} />
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-border/80 bg-card/95 backdrop-blur-lg pb-safe"
      >
        <div className="grid grid-cols-5 h-14">
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = tab.exact
              ? location.pathname === tab.href
              : location.pathname.startsWith(tab.href);

            return (
              <NavLink
                key={tab.href}
                to={tab.href}
                className={cn(
                  'relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors',
                  isActive ? 'text-primary font-semibold' : 'text-muted-foreground active:text-foreground'
                )}
              >
                <div className="relative">
                  <Icon className="w-[18px] h-[18px]" />
                  {tab.showBadge && unreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-2 h-3.5 min-w-[14px] px-0.5 rounded-full bg-destructive text-[9px] font-bold text-destructive-foreground flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </div>
                <span className="truncate max-w-full px-1">{tab.name}</span>
                {isActive && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-primary" />
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Global Modals & Notifications */}
      <CommandPalette
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onOpenNewTask={() => setIsNewTaskOpen(true)}
      />

      <CreateTaskModal
        isOpen={isNewTaskOpen}
        onClose={() => setIsNewTaskOpen(false)}
      />

      <ToastContainer />
    </div>
  );
}
