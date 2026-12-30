import { Controller, Get, Inject, Logger, Query, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import {
  DomainError,
  OAuthNotConfigured,
  OAuthStateMismatch,
} from "../common/problem/domain-errors";
import { toProblem } from "../common/problem/problem";
import { AuthService } from "./auth.service";
import { GoogleService } from "./google.service";
import {
  clearOAuthCookie,
  newOAuthFlow,
  readOAuthCookie,
  setOAuthCookie,
} from "./oauth-flow";
import { TokensService } from "./tokens.service";

// Тип помилки передаємо в адресі, текст для людини — на фронтенді
function errorCode(err: unknown): string {
  if (err instanceof DomainError) return toProblem(err).type.replace("/errors/", "");
  return "oauth-failed";
}

function str(v: unknown): string | undefined {
  return typeof v === "string" && v.length > 0 ? v : undefined;
}

@Controller("auth/google")
export class GoogleAuthController {
  private readonly logger = new Logger(GoogleAuthController.name);

  constructor(
    @Inject(GoogleService) private readonly google: GoogleService,
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(TokensService) private readonly tokens: TokensService,
  ) {}

  @Get()
  start(@Res() res: Response): void {
    if (!this.google.configured) {
      const code = errorCode(new OAuthNotConfigured());
      res.redirect(`/login?oauthError=${encodeURIComponent(code)}`);
      return;
    }
    const flow = newOAuthFlow();
    setOAuthCookie(res, flow);
    res.redirect(this.google.authUrl(flow));
  }

  // Маршрут відкривається переходом браузера, а не fetch: помилки — перенаправлення,
  // бо problem+json користувач побачив би як сирий JSON замість сторінки.
  @Get("callback")
  async callback(
    @Query("code") code: unknown,
    @Query("state") state: unknown,
    @Query("error") error: unknown,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const flow = readOAuthCookie(req);
    clearOAuthCookie(res); // одноразово

    try {
      if (str(error)) throw new OAuthStateMismatch(); // натиснули «Скасувати»
      const authCode = str(code);
      const returnedState = str(state);
      if (!flow || !authCode || returnedState !== flow.state) throw new OAuthStateMismatch();

      const claims = await this.google.finish(authCode, flow);
      const result = await this.auth.loginWithGoogle(claims);

      // Далі — наша власна пара токенів, та сама, що й при вході паролем
      this.tokens.setRefreshCookie(res, result.refreshToken);
      res.redirect("/me");
    } catch (err) {
      if (!(err instanceof DomainError)) {
        this.logger.warn(`Вхід через Google не вдався: ${err instanceof Error ? err.message : String(err)}`);
      }
      res.redirect(`/login?oauthError=${encodeURIComponent(errorCode(err))}`);
    }
  }
}
