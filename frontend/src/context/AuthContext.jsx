import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('hostel_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('hostel_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('hostel_token')));

  const saveSession = (nextToken, nextUser) => {
    localStorage.setItem('hostel_token', nextToken);
    localStorage.setItem('hostel_user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  };

  const logout = () => {
    localStorage.removeItem('hostel_token');
    localStorage.removeItem('hostel_user');
    setToken(null);
    setUser(null);
  };

  const refreshUser = async () => {
    try {
      const { data } = await api.get('/auth/me');
      localStorage.setItem('hostel_user', JSON.stringify(data.user));
      setUser(data.user);
    } catch {
      logout();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      refreshUser();
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (credentials) => {
    const { data } = await api.post('/auth/login', credentials);
    saveSession(data.token, data.user);
    return data.user;
  };

  const register = async (payload, isBootstrapAdmin = false) => {
    const endpoint = isBootstrapAdmin ? '/auth/bootstrap-admin' : '/auth/register';
    const { data } = await api.post(endpoint, payload);
    saveSession(data.token, data.user);
    return data.user;
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
