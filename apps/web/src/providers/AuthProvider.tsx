'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUserDto } from '@codetoscale/contracts';
import { fetchCurrentUser, logoutWithApi } from '@/lib/apiClient';

interface AuthContextValue {
  user: AuthUserDto | null;
  loading: boolean;
  isAdmin: boolean;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: false,
  isAdmin: false,
  refreshAuth: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { data: user = null, isLoading } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: fetchCurrentUser,
    retry: 0,
    staleTime: 60_000,
  });

  async function refreshAuth() {
    await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
  }

  async function logout() {
    await logoutWithApi();
    queryClient.setQueryData(['auth', 'me'], null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading: isLoading,
        isAdmin: user?.role === 'admin',
        refreshAuth,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
