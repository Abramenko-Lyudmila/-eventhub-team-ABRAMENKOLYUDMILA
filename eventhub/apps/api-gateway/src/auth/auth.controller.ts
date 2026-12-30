import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
  Inject,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { z } from "zod";
import { AuthService } from "./auth.service";
import { type AuthResult } from "./auth.service";
import { JwtAuthGuard, type AuthenticatedRequest } from "./jwt-auth.guard";
import { TokensService } from "./tokens.service";

const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(10).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128),
});

@Controller("auth")
export class AuthController {
  constructor(
    @Inject(AuthService) private readonly authService: AuthService,
    @Inject(TokensService) private readonly tokensService: TokensService,
  ) {}

  @Post("register")
  async register(
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Omit<AuthResult, "refreshToken">> {
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpException(
        {
          type: "/errors/validation-error",
          title: "Некоректні дані реєстрації",
          status: HttpStatus.BAD_REQUEST,
          detail: parsed.error.issues.map((i) => i.message).join("; "),
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    const result = await this.authService.register(parsed.data.email, parsed.data.password);
    this.tokensService.setRefreshCookie(res, result.refreshToken);
    res.status(HttpStatus.CREATED);
    return this.toPublicAuthResponse(result);
  }

  @Post("login")
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Omit<AuthResult, "refreshToken">> {
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpException(
        {
          type: "/errors/validation-error",
          title: "Некоректні дані входу",
          status: HttpStatus.BAD_REQUEST,
          detail: parsed.error.issues.map((i) => i.message).join("; "),
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    const result = await this.authService.login(parsed.data.email, parsed.data.password);
    this.tokensService.setRefreshCookie(res, result.refreshToken);
    return this.toPublicAuthResponse(result);
  }

  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Omit<AuthResult, "refreshToken">> {
    const rawRefreshToken = this.tokensService.readRefreshCookie(req);
    const result = await this.authService.refresh(rawRefreshToken);
    this.tokensService.setRefreshCookie(res, result.refreshToken);
    return this.toPublicAuthResponse(result);
  }

  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    const rawRefreshToken = this.tokensService.readRefreshCookie(req);
    await this.authService.logout(rawRefreshToken);
    this.tokensService.clearRefreshCookie(res);
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  async me(@Req() req: AuthenticatedRequest) {
    return this.authService.me(req.user!.sub);
  }

  private toPublicAuthResponse(result: AuthResult): Omit<AuthResult, "refreshToken"> {
    return {
      accessToken: result.accessToken,
      tokenType: result.tokenType,
      expiresIn: result.expiresIn,
      user: result.user,
    };
  }
}
