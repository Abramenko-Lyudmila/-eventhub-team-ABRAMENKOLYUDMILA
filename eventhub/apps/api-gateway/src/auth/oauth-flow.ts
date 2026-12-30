import { createHash, randomBytes } from "node:crypto";
import type { Request, Response } from "express";
import { env } from "../config/env";

export interface OAuthFlow {
  state: string;
  verifier: string;
  nonce: string;
}

// Дані користувача з id_token, потрібні для входу
export interface GoogleClaims {
  sub: string;
  email?: string;
  email_verified?: boolean;
}

export const OAUTH_COOKIE_NAME = "oauthFlow";

// randomBytes, а не Math.random: усе, що стосується безпеки, — лише криптографічний генератор
function random(): string {
  return randomBytes(32).toString("base64url");
}

export function newOAuthFlow(): OAuthFlow {
  return {
    state: random(), // захист від login CSRF
    verifier: random(), // PKCE: секрет, що лишається в нас
    nonce: random(), // захист від повторного використання id_token
  };
}

export function codeChallenge(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

// Lax, а не Strict: повернення з Google — це перехід, ініційований іншим сайтом.
// Strict-cookie в такому переході браузер не надсилає, і вхід не працював би ніколи.
function cookieOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/auth",
  };
}

export function setOAuthCookie(res: Response, flow: OAuthFlow): void {
  const encoded = Buffer.from(JSON.stringify(flow), "utf8").toString("base64url");
  res.cookie(OAUTH_COOKIE_NAME, encoded, { ...cookieOptions(), maxAge: 10 * 60 * 1000 });
}

export function clearOAuthCookie(res: Response): void {
  res.clearCookie(OAUTH_COOKIE_NAME, cookieOptions());
}

export function readOAuthCookie(req: Request): OAuthFlow | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;

  for (const part of header.split(";")) {
    const [rawName, ...rest] = part.trim().split("=");
    if (rawName !== OAUTH_COOKIE_NAME) continue;
    try {
      const parsed: unknown = JSON.parse(
        Buffer.from(rest.join("="), "base64url").toString("utf8"),
      );
      if (typeof parsed === "object" && parsed !== null) {
        const { state, verifier, nonce } = parsed as Record<string, unknown>;
        if (typeof state === "string" && typeof verifier === "string" && typeof nonce === "string") {
          return { state, verifier, nonce };
        }
      }
    } catch {
      // пошкоджена cookie — вважаємо, що потоку немає
    }
    return undefined;
  }
  return undefined;
}
