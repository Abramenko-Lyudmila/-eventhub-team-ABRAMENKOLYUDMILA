// Тонкий клієнт для ендпоінтів авторизації й кабінету організатора.
// Типи тіл запитів і подій беруться з @eventhub/contracts; рукописними лишаються
// тільки відповіді /auth/*, яких немає в OpenAPI-специфікації.

export type Role = "USER" | "ORGANIZER" | "ADMIN";

export interface SessionUser {
  id: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface Session {
  accessToken: string;
  user: SessionUser;
}

export class ApiError extends Error {
  status: number;
  type: string;

  constructor(status: number, type: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.type = type;
  }
}

const BASE: string = import.meta.env.VITE_API_URL ?? "/api";

// Access-токен — лише в пам'яті: його не можна вкрасти з localStorage через XSS.
let accessToken: string | undefined;

export function setAccessToken(token: string | undefined): void {
  accessToken = token;
}

// Усі виклики оновлення сесії ділять один проміс: у StrictMode ефект запускається двічі,
// а два паралельні refresh підряд система вважала б повторним використанням токена.
let refreshing: Promise<Session | undefined> | undefined;

export function refreshSession(): Promise<Session | undefined> {
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${BASE}/auth/refresh`, { method: "POST", credentials: "include" });
      if (!res.ok) {
        accessToken = undefined;
        return undefined;
      }
      const session = (await res.json()) as Session;
      accessToken = session.accessToken;
      return session;
    } finally {
      refreshing = undefined;
    }
  })();
  return refreshing;
}

async function request(path: string, init: RequestInit): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  return fetch(`${BASE}${path}`, { ...init, headers, credentials: "include" });
}

export async function http<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
  const res = await request(path, init);

  // access-токен прострочився: один раз тихо оновлюємо сесію й повторюємо запит
  if (res.status === 401 && !retried && !path.startsWith("/auth/")) {
    const session = await refreshSession();
    if (session) return http<T>(path, init, true);
  }

  if (res.status === 204) return undefined as T;

  const body = (await res.json().catch(() => undefined)) as
    | { type?: string; title?: string; detail?: string }
    | undefined;

  if (!res.ok) {
    throw new ApiError(
      res.status,
      body?.type ?? "about:blank",
      body?.detail ?? body?.title ?? res.statusText,
    );
  }
  return body as T;
}
