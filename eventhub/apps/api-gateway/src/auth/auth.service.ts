import { randomUUID } from "node:crypto";
import { HttpException, HttpStatus, Inject, Injectable } from "@nestjs/common";
import { Prisma, type Role } from "@prisma/client";
import * as argon2 from "argon2";
import { PrismaService } from "../prisma/prisma.service";
import {
  AccountExistsWithPassword,
  OAuthEmailNotVerified,
} from "../common/problem/domain-errors";
import type { GoogleClaims } from "./oauth-flow";
import { TokensService } from "./tokens.service";

export interface SafeUser {
  id: string;
  email: string;
  role: Role;
  createdAt: Date;
}

export interface AuthResult {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  user: SafeUser;
  refreshToken: string;
}

// Заранее вычисленный валидный Argon2id-хеш для выравнивания времени ответа при несуществующем email
const DUMMY_ARGON2_HASH =
  "$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHQxMjM0NTY$Rq0s7k3v7x9z2m5n8p1q4r7t0v3w6y9z";

@Injectable()
export class AuthService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(TokensService) private readonly tokensService: TokensService,
  ) {}

  async register(emailRaw: string, password: string): Promise<AuthResult> {
    const email = this.normalizeEmail(emailRaw);
    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
    });

    let user: SafeUser;
    try {
      user = await this.prisma.user.create({
        data: {
          email,
          passwordHash,
          role: "USER",
        },
        select: {
          id: true,
          email: true,
          role: true,
          createdAt: true,
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw new HttpException(
          {
            type: "/errors/email-taken",
            title: "Email уже зайнятий",
            status: HttpStatus.CONFLICT,
            detail: "Обліковий запис із цим email уже зареєстровано",
          },
          HttpStatus.CONFLICT,
        );
      }
      throw err;
    }

    return this.issueSession(user, randomUUID());
  }

  async login(emailRaw: string, password: string): Promise<AuthResult> {
    const email = this.normalizeEmail(emailRaw);
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        role: true,
        createdAt: true,
        passwordHash: true,
      },
    });

    const hashToVerify = user?.passwordHash ?? DUMMY_ARGON2_HASH;
    let passwordValid: boolean;
    try {
      passwordValid = await argon2.verify(hashToVerify, password);
    } catch {
      passwordValid = false;
    }

    if (!user || !passwordValid) {
      throw new HttpException(
        {
          type: "/errors/invalid-credentials",
          title: "Невірні облікові дані",
          status: HttpStatus.UNAUTHORIZED,
          detail: "Невірний email або пароль",
        },
        HttpStatus.UNAUTHORIZED,
      );
    }

    return this.issueSession(
      { id: user.id, email: user.email, role: user.role, createdAt: user.createdAt },
      randomUUID(),
    );
  }

  async refresh(rawRefreshToken: string | undefined): Promise<AuthResult> {
    if (!rawRefreshToken) {
      this.throwUnauthorized("Відсутній refresh-токен");
    }

    const tokenHash = this.tokensService.hashRefreshToken(rawRefreshToken);
    const record = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            createdAt: true,
          },
        },
      },
    });

    if (!record) {
      this.throwUnauthorized("Невалідний refresh-токен");
    }

    const now = new Date();

    // Повторное использование уже ротированного токена -> отзываем всё семейство
    if (record.usedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { familyId: record.familyId, revokedAt: null },
        data: { revokedAt: now },
      });
      this.throwUnauthorized("Виявлено повторне використання refresh-токена");
    }

    if (record.revokedAt || record.expiresAt <= now) {
      this.throwUnauthorized("Refresh-токен відкликано або прострочено");
    }

    const nextRefresh = this.tokensService.generateRefreshToken();

    await this.prisma.$transaction([
      this.prisma.refreshToken.update({
        where: { id: record.id },
        data: { usedAt: now },
      }),
      this.prisma.refreshToken.create({
        data: {
          userId: record.userId,
          familyId: record.familyId,
          tokenHash: nextRefresh.tokenHash,
          expiresAt: nextRefresh.expiresAt,
        },
      }),
    ]);

    const accessToken = await this.tokensService.signAccessToken(record.user);

    return {
      accessToken,
      tokenType: "Bearer",
      expiresIn: this.tokensService.getAccessTtlSeconds(),
      user: record.user,
      refreshToken: nextRefresh.rawToken,
    };
  }

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) {
      return;
    }
    const tokenHash = this.tokensService.hashRefreshToken(rawRefreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async me(userId: string): Promise<SafeUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });
    if (!user) {
      this.throwUnauthorized("Користувача не знайдено");
    }
    return user;
  }

  async loginWithGoogle(claims: GoogleClaims): Promise<AuthResult> {
    const user = await this.resolveGoogleUser(claims);
    return this.issueSession(user, randomUUID());
  }

  private async resolveGoogleUser(claims: GoogleClaims): Promise<SafeUser> {
    const safe = {
      id: true,
      email: true,
      role: true,
      createdAt: true,
    } satisfies Prisma.UserSelect;

    // 1. Уже прив'язаний — за парою «провайдер + sub». Не за поштою:
    // пошту в Google можна змінити, sub — ніколи.
    const linked = await this.prisma.oAuthAccount.findUnique({
      where: { provider_providerSubject: { provider: "google", providerSubject: claims.sub } },
      include: { user: { select: safe } },
    });
    if (linked) return linked.user;

    if (!claims.email || claims.email_verified !== true) throw new OAuthEmailNotVerified();
    const email = this.normalizeEmail(claims.email);

    // 2. Пошта вже зареєстрована: зв'язуємо лише якщо її підтверджено з обох боків
    const existing = await this.prisma.user.findUnique({
      where: { email },
      select: { ...safe, emailVerified: true },
    });
    if (existing) {
      if (!existing.emailVerified) throw new AccountExistsWithPassword();
      await this.prisma.oAuthAccount.create({
        data: { userId: existing.id, provider: "google", providerSubject: claims.sub },
      });
      return {
        id: existing.id,
        email: existing.email,
        role: existing.role,
        createdAt: existing.createdAt,
      };
    }

    // 3. Новий користувач — без пароля, пошту підтверджено Google
    return this.prisma.user.create({
      data: {
        email,
        emailVerified: true,
        role: "USER",
        oauthAccounts: { create: { provider: "google", providerSubject: claims.sub } },
      },
      select: safe,
    });
  }

  private async issueSession(user: SafeUser, familyId: string): Promise<AuthResult> {
    const refresh = this.tokensService.generateRefreshToken();
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        familyId,
        tokenHash: refresh.tokenHash,
        expiresAt: refresh.expiresAt,
      },
    });

    const accessToken = await this.tokensService.signAccessToken(user);

    return {
      accessToken,
      tokenType: "Bearer",
      expiresIn: this.tokensService.getAccessTtlSeconds(),
      user,
      refreshToken: refresh.rawToken,
    };
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private throwUnauthorized(detail: string): never {
    throw new HttpException(
      {
        type: "/errors/unauthorized",
        title: "Необхідна автентифікація",
        status: HttpStatus.UNAUTHORIZED,
        detail,
      },
      HttpStatus.UNAUTHORIZED,
    );
  }
}
