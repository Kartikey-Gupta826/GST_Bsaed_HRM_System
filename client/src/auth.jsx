import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler, tokenStore } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(Boolean(tokenStore.get()));

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    setCompany(null);
  }, []);

  const refresh = useCallback(async () => {
    const data = await api('/auth/me');
    setUser(data.user);
    setCompany(data.company);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!tokenStore.get()) return;
    refresh().catch(logout).finally(() => setLoading(false));
  }, [logout, refresh]);

  const startSession = useCallback(async (token) => {
    tokenStore.set(token);
    await refresh();
  }, [refresh]);

  const value = useMemo(() => ({
    user, company, loading, logout, refresh,
    login: async (email, password) => startSession((await api('/auth/login', { method: 'POST', body: { email, password } })).token),
    signup: async (payload) => startSession((await api('/auth/signup', { method: 'POST', body: payload })).token),
    acceptInvite: async (payload) => startSession((await api('/invites/accept', { method: 'POST', body: payload })).token),
    isAdmin: user?.role === 'admin',
    canAssign: ['admin', 'manager', 'team_lead'].includes(user?.role),
    canInvite: ['admin', 'manager'].includes(user?.role),
  }), [user, company, loading, logout, refresh, startSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
