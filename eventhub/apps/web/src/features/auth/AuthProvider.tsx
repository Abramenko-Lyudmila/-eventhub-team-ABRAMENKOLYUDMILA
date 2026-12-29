import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  http,
  refreshSession,
  setAccessToken,
  type Session,
  type SessionUser,
} from "../../api/http";
import { AuthContext, type AuthStatus, type AuthValue } from "./useAuth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<SessionUser | null>(null);

  // Після F5 токен у пам'яті зникає, а refresh-cookie лишається: відновлюємо сесію
  useEffect(() => {
    let cancelled = false;
    void refreshSession().then((session) => {
      if (cancelled) return;
      setUser(session?.user ?? null);
      setStatus(session ? "authenticated" : "anonymous");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const session = await http<Session>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setAccessToken(session.accessToken);
    setUser(session.user);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(async () => {
    try {
      await http<void>("/auth/logout", { method: "POST" });
    } finally {
      setAccessToken(undefined);
      setUser(null);
      setStatus("anonymous");
      queryClient.clear(); // дані попереднього користувача не мають лишитись у кеші
    }
  }, [queryClient]);

  const value = useMemo<AuthValue>(
    () => ({ status, user, login, logout }),
    [status, user, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
