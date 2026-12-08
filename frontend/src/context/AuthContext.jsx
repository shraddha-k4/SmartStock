import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [assignedShop, setAssignedShop] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState([]);
  const [publicConfig, setPublicConfig] = useState({
    appName: 'SmartStock',
    supportEmail: 'support@smartstock.app',
    supportPhone: '+919876543210',
  });

  const notify = useCallback((type, message) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const data = await apiRequest('/api/auth/me');
      setUser(data.user);
      setAssignedShop(data.assignedShop || null);
      return data.user;
    } catch {
      setUser(null);
      setAssignedShop(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await fetch('/api/auth/csrf', { credentials: 'include' });
        const [meRes, cfgRes] = await Promise.allSettled([
          apiRequest('/api/auth/me'),
          apiRequest('/api/config/public'),
        ]);
        if (!mounted) return;
        if (meRes.status === 'fulfilled') {
          setUser(meRes.value.user);
          setAssignedShop(meRes.value.assignedShop || null);
        }
        if (cfgRes.status === 'fulfilled') {
          setPublicConfig(cfgRes.value);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const login = async ({ role, identifier, password, totpCode }) => {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { role, identifier, password, totpCode },
    });
    if (data.mfaRequired) {
      return data;
    }
    setUser(data.user);
    setAssignedShop(data.assignedShop || null);
    notify('success', data.message || 'Signed in successfully');
    return data;
  };

  const verifyMfaLogin = async ({ mfaToken, totpCode }) => {
    const data = await apiRequest('/api/auth/mfa/verify-login', {
      method: 'POST',
      body: { mfaToken, totpCode },
    });
    setUser(data.user);
    await refreshMe();
    notify('success', 'Multi-factor verification succeeded');
    return data;
  };

  const signup = async ({ name, email, phone, password }) => {
    const data = await apiRequest('/api/auth/signup', {
      method: 'POST',
      body: { name, email, phone, password },
    });
    setUser(data.user);
    setAssignedShop(null);
    notify('success', data.message || 'Account created successfully');
    return data;
  };

  const logout = async (everywhere = false) => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST', body: { everywhere } });
    } catch {
      // Clear local state regardless
    }
    setUser(null);
    setAssignedShop(null);
    notify('success', 'Signed out securely');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        assignedShop,
        setAssignedShop,
        loading,
        publicConfig,
        toasts,
        notify,
        dismissToast,
        login,
        verifyMfaLogin,
        signup,
        logout,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
