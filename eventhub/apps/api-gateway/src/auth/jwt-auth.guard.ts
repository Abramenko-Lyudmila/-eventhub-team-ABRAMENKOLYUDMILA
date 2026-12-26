import type { CanActivate, ExecutionContext } from "@nestjs/common";
import { HttpException, HttpStatus, Inject, Injectable } from "@nestjs/common";
import type { Request } from "express";
import { TokensService, type AccessTokenPayload } from "./tokens.service";

export interface AuthenticatedRequest extends Request {
  user?: AccessTokenPayload;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(@Inject(TokensService) private readonly tokensService: TokensService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = req.headers.authorization;

    if (!header || !header.startsWith("Bearer ")) {
      throw new HttpException(
        {
          type: "/errors/unauthorized",
          title: "Необхідна автентифікація",
          status: HttpStatus.UNAUTHORIZED,
          detail: "Відсутній або некоректний заголовок Authorization",
        },
        HttpStatus.UNAUTHORIZED,
      );
    }

    const token = header.slice("Bearer ".length).trim();
    try {
      req.user = await this.tokensService.verifyAccessToken(token);
      return true;
    } catch {
      throw new HttpException(
        {
          type: "/errors/unauthorized",
          title: "Необхідна автентифікація",
          status: HttpStatus.UNAUTHORIZED,
          detail: "Невалідний або прострочений access-токен",
        },
        HttpStatus.UNAUTHORIZED,
      );
    }
  }
}
