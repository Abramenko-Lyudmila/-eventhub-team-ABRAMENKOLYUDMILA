import {
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Role } from "@prisma/client";
import type { AuthenticatedRequest } from "../../auth/jwt-auth.guard";
import { Forbidden, Unauthenticated } from "../problem/domain-errors";
import { ROLES_KEY } from "./roles.decorator";

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    // спершу метадані методу, потім класу: @Roles над методом перевизначає клас
    const required = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();

    // Страховка на випадок, якщо хтось переставить guard'и місцями:
    // не зрозумів ситуацію — забороняємо, а не пропускаємо.
    if (!req.user) throw new Unauthenticated();

    if (!required.includes(req.user.role)) throw new Forbidden();
    return true;
  }
}
