import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AuthState, TenantSummary, User } from '../../types/auth.types';

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      activeTenant: null,
      availableTenants: [],
      accessToken: null,
      isAuthenticated: false,
      isLoading: false,

      setAuth: ({ user, activeTenant, availableTenants, accessToken }) =>
        set((state) => ({
          user,
          activeTenant:
            activeTenant !== undefined
              ? activeTenant
              : state.activeTenant || (availableTenants && availableTenants[0]) || null,
          availableTenants:
            availableTenants !== undefined ? availableTenants : state.availableTenants,
          accessToken,
          isAuthenticated: Boolean(user && accessToken),
          isLoading: false
        })),

      setActiveTenant: (tenant: TenantSummary) =>
        set({
          activeTenant: tenant
        }),

      setAvailableTenants: (tenants: TenantSummary[]) =>
        set({
          availableTenants: tenants
        }),

      clearAuth: () =>
        set({
          user: null,
          activeTenant: null,
          availableTenants: [],
          accessToken: null,
          isAuthenticated: false,
          isLoading: false
        })
    }),
    {
      name: 'ai_work_os_auth_session'
    }
  )
);
