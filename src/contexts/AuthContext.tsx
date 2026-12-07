import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ApiError } from '../services/api';
import {
  changePassword,
  createUser,
  getCurrentUser,
  loginUser,
  logoutUser,
  sessionToUser,
  updateUser,
} from '../services/userService';
import type { AuthUser, ChangePasswordInput, UpdateUserInput } from '../types/user';
import {
  clearRefreshToken,
  clearSession,
  readAccessToken,
  readRefreshToken,
  readSession,
  writeAccessToken,
  writeRefreshToken,
  writeSession,
} from '../utils/storage';

interface RegisterData {
  username: string;
  email: string;
  password: string;
}

export interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => void;
  updateProfile: (input: UpdateUserInput) => Promise<void>;
  changePassword: (input: ChangePasswordInput) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const session = readSession();
    const hasTokens = Boolean(readAccessToken() || readRefreshToken());
    if (session && !hasTokens) {
      clearSession();
      return null;
    }
    return session;
  });

  useEffect(() => {
    function handleExpired() {
      clearSession();
      setUser(null);
    }
    window.addEventListener('auth:expired', handleExpired);
    return () => window.removeEventListener('auth:expired', handleExpired);
  }, []);

  useEffect(() => {
    if (!readAccessToken() && !readRefreshToken()) return;

    let active = true;
    getCurrentUser()
      .then((me) => {
        if (!active) return;
        if (me.isActive === false) {
          clearSession();
          setUser(null);
          return;
        }
        const account = sessionToUser(me);
        writeSession(account);
        setUser(account);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.isNetworkError) {
          return;
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await loginUser({
      email: email.trim().toLowerCase(),
      password,
    });

    writeAccessToken(response.accessToken);
    if (response.refreshToken) {
      writeRefreshToken(response.refreshToken);
    }

    const account = sessionToUser(response);
    writeSession(account);
    setUser(account);
  }, []);

  const register = useCallback(async ({ username, email, password }: RegisterData) => {
    const cleanUsername = username.trim();
    const normalizedEmail = email.trim().toLowerCase();

    await createUser({
      username: cleanUsername,
      email: normalizedEmail,
      password,
    });

    const response = await loginUser({
      email: normalizedEmail,
      password,
    });

    writeAccessToken(response.accessToken);
    if (response.refreshToken) {
      writeRefreshToken(response.refreshToken);
    }

    const account = sessionToUser(response);
    writeSession(account);
    setUser(account);
  }, []);

  const logout = useCallback(() => {
    const accessToken = readAccessToken();
    const refreshToken = readRefreshToken();
    clearSession();
    setUser(null);
    if (accessToken || refreshToken) {
      void logoutUser(accessToken, refreshToken).catch(() => undefined);
    }
  }, []);

  const updateProfile = useCallback(async (input: UpdateUserInput) => {
    const current = readSession();
    if (!current) throw new Error('Nenhum usuário autenticado.');

    await updateUser(input);

    const updated: AuthUser = {
      ...current,
      username: input.username,
      email: input.email,
    };
    writeSession(updated);
    setUser(updated);
  }, []);

  const changePasswordFn = useCallback(async (input: ChangePasswordInput) => {
    const current = readSession();
    if (!current) throw new Error('Nenhum usuário autenticado.');

    await changePassword(input);
    clearRefreshToken();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      updateProfile,
      changePassword: changePasswordFn,
    }),
    [user, login, register, logout, updateProfile, changePasswordFn],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider.');
  }
  return context;
}
