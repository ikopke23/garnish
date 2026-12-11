import { createContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react';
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
  // The token whose is_admin came from a successful /me. A later failed /me for
  // the same token keeps that value instead of demoting the user.
  const adminKnownFor = useRef<string | null>(null);

  const login = (newToken: string) => {
    localStorage.setItem('token', newToken);
    adminKnownFor.current = null;
    setToken(newToken);
    setUser(parseJwt(newToken));
  };

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    adminKnownFor.current = null;
    setToken(null);
    setUser(null);
  }, []);

  // Fetches /me for `t` and merges is_admin into user. `isStale` lets the caller
  // drop the result if the token changed meanwhile. A 401 logs out. Any other
  // failure keeps the is_admin from an earlier successful /me for the same
  // token (so a transient error on a refresh doesn't demote an admin), and
  // otherwise falls back to false. Note: /me also returns a fresh token, which
  // is deliberately not passed to login() (that would loop).
  const checkMe = useCallback(async (t: string, isStale: () => boolean) => {
    let isAdmin: boolean | null = null;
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
    if (isAdmin !== null) {
      const known = isAdmin;
      adminKnownFor.current = t;
      setUser(prev => (prev ? { ...prev, is_admin: known } : prev));
    } else if (adminKnownFor.current !== t) {
      setUser(prev => (prev ? { ...prev, is_admin: false } : prev));
    }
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
