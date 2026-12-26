import { createHash, randomBytes } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { Role } from "@prisma/client";
import type { CookieOptions, Request, Response } from "express";

export const REFRESH_COOKIE_NAME = "eventhub_refresh";

export interface AccessTokenPayload {
  sub: string;
  role: Role;
}

@Injectable()
export class TokensService {
  private readonly refreshTtlDays = Number(process.env.REFRESH_TTL_DAYS ?? 14);
  private readonly accessTtlSeconds = Number(process.env.JWT_ACCESS_TTL_SECONDS ?? 900);

  constructor(@Inject(JwtService) private readonly jwtService: JwtService) {}

  signAccessToken(user: { id: string; role: Role }): Promise<string> {
    const payload: AccessTokenPayload = { sub: user.id, role: user.role };
    return this.jwtService.signAsync(payload);
  }

  verifyAccessToken(token: string): Promise<AccessTokenPayload> {
    return this.jwtService.verifyAsync<AccessTokenPayload>(token);
  }

  getAccessTtlSeconds(): number {
    return this.accessTtlSeconds;
  }

  generateRefreshToken(): { rawToken: string; tokenHash: string; expiresAt: Date } {
    const rawToken = randomBytes(48).toString("base64url");
    const tokenHash = this.hashRefreshToken(rawToken);
    const expiresAt = new Date(Date.now() + this.refreshTtlDays * 24 * 60 * 60 * 1000);
    return { rawToken, tokenHash, expiresAt };
  }

  hashRefreshToken(rawToken: string): string {
    return createHash("sha256").update(rawToken).digest("hex");
  }

  getRefreshCookieOptions(): CookieOptions {
    const isProd = process.env.NODE_ENV === "production";
    return {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      path: "/auth",
      maxAge: this.refreshTtlDays * 24 * 60 * 60 * 1000,
    };
  }

  setRefreshCookie(res: Response, rawToken: string): void {
    res.cookie(REFRESH_COOKIE_NAME, rawToken, this.getRefreshCookieOptions());
  }

  clearRefreshCookie(res: Response): void {
    res.clearCookie(REFRESH_COOKIE_NAME, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/auth",
    });
  }

  readRefreshCookie(req: Request): string | undefined {
    const cookies = req.cookies as Record<string, unknown> | undefined;
    const value = cookies?.[REFRESH_COOKIE_NAME];
    return typeof value === "string" && value.length > 0 ? value : undefined;
  }
}
