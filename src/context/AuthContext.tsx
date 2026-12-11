import { createContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { ApiError } from '../api/client';
import { getMe } from '../api/me';

interface AuthUser {
  uid: string;
  username: string;
  is_admin: boolean;
}

interface AuthContextType {
  token: string | null;
  user: AuthUser | null;
  login: (token: string) => void;
  logout: () => void;
  isAuthenticated: boolean;
  /** True once the /me check for the current token has finished (or there is no token). */
  meLoaded: boolean;
  /** Re-fetches /me and updates `user.is_admin`. */
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  token: null,
  user: null,
  login: () => {},
  logout: () => {},
  isAuthenticated: false,
  meLoaded: true,
  refreshMe: async () => {},
});

function parseJwt(token: string): AuthUser | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return { uid: payload.uid, username: payload.username, is_admin: false };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('token'));
  const [user, setUser] = useState<AuthUser | null>(() => {
    const t = localStorage.getItem('token');
    return t ? parseJwt(t) : null;
  });
  // The token whose /me check has finished. meLoaded is derived from it, so a
  // new token is "not loaded" from the same render that sets it.
  const [meLoadedFor, setMeLoadedFor] = useState<string | null>(null);

  const login = (newToken: string) => {
    localStorage.setItem('token', newToken);
    setToken(newToken);
    setUser(parseJwt(newToken));
  };

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
  }, []);

  // Fetches /me for `t` and merges is_admin into user. `isStale` lets the caller
  // drop the result if the token changed meanwhile. Note: /me also returns a
  // fresh token, which is deliberately not passed to login() (that would loop).
  const checkMe = useCallback(async (t: string, isStale: () => boolean) => {
    let isAdmin = false;
    try {
      const me = await getMe(t);
      isAdmin = !!me.is_admin;
    } catch (e) {
      if (isStale()) return;
      if (e instanceof ApiError && e.status === 401) {
        logout();
        return;
      }
    }
    if (isStale()) return;
    setUser(prev => (prev ? { ...prev, is_admin: isAdmin } : prev));
    setMeLoadedFor(t);
  }, [logout]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    void checkMe(token, () => cancelled);
    return () => {
      cancelled = true;
    };
  }, [token, checkMe]);

  const refreshMe = useCallback(async () => {
    if (!token) return;
    const t = token;
    await checkMe(t, () => localStorage.getItem('token') !== t);
  }, [token, checkMe]);

  const meLoaded = !token || meLoadedFor === token;

  return (
    <AuthContext.Provider value={{ token, user, login, logout, isAuthenticated: !!token, meLoaded, refreshMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export { AuthContext };
