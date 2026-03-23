import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { login as apiLogin, register as apiRegister } from './api';

interface User { id: string; name: string; email: string; }
interface AuthCtx {
  user: User | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  loading: boolean;
}

const AuthContext = createContext<AuthCtx>({} as AuthCtx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = localStorage.getItem('edumind_token');
    const u = localStorage.getItem('edumind_user');
    if (t && u) { setToken(t); setUser(JSON.parse(u)); }
    setLoading(false);
  }, []);

  const login = async (email: string, password: string) => {
    const data = await apiLogin({ email, password });
    localStorage.setItem('edumind_token', data.token);
    localStorage.setItem('edumind_user', JSON.stringify(data.user));
    setToken(data.token); setUser(data.user);
  };

  const register = async (name: string, email: string, password: string) => {
    const data = await apiRegister({ name, email, password });
    localStorage.setItem('edumind_token', data.token);
    localStorage.setItem('edumind_user', JSON.stringify(data.user));
    setToken(data.token); setUser(data.user);
  };

  const logout = () => {
    localStorage.removeItem('edumind_token');
    localStorage.removeItem('edumind_user');
    setToken(null); setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
