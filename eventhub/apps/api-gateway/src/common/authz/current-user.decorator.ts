import { createParamDecorator, type ExecutionContext } from "@nestjs/common";
import type { Role } from "@prisma/client";
import type { AuthenticatedRequest } from "../../auth/jwt-auth.guard";
import { Unauthenticated } from "../problem/domain-errors";

export interface AuthUser {
  id: string;
  role: Role;
}

// Достає користувача, якого поклав у запит JwtAuthGuard (sub → id)
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!req.user) throw new Unauthenticated();
    return { id: req.user.sub, role: req.user.role };
  },
);
