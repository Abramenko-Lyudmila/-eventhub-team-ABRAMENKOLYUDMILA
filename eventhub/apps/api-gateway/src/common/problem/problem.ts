import { HttpException } from "@nestjs/common";
import {
  EventNotFound,
  Forbidden,
  InvalidCursor,
  RequestValidationFailed,
  Unauthenticated,
  VenueNotFound,
  OAuthStateMismatch,
  OAuthEmailNotVerified,
  AccountExistsWithPassword,
  OAuthNotConfigured,
  type ValidationIssue,
} from "./domain-errors";

// RFC 9457 Problem Details
export interface ProblemBody {
  type: string;
  title: string;
  status: number;
  detail?: string;
  errors?: ValidationIssue[];
}

export function toProblem(err: unknown): ProblemBody {
  if (err instanceof RequestValidationFailed) {
    return {
      type: "/errors/invalid-query",
      title: "Некоректний параметр запиту",
      status: 400,
      detail: err.issues.map((i) => `${i.field}: ${i.message}`).join("; "),
      errors: err.issues,
    };
  }

  if (err instanceof InvalidCursor) {
    return {
      type: "/errors/invalid-cursor",
      title: "Некоректний курсор",
      status: 400,
      detail: err.message,
    };
  }

  if (err instanceof Unauthenticated) {
    return {
      type: "/errors/unauthorized",
      title: "Необхідна автентифікація",
      status: 401,
      detail: err.message,
    };
  }

  if (err instanceof Forbidden) {
    return {
      type: "/errors/forbidden",
      title: "Доступ заборонено",
      status: 403,
      detail: err.message,
    };
  }

  if (err instanceof EventNotFound) {
    return {
      type: "/errors/not-found",
      title: "Подію не знайдено",
      status: 404,
      detail: err.message,
    };
  }

  if (err instanceof VenueNotFound) {
    return {
      type: "/errors/unknown-venue",
      title: "Невідомий майданчик",
      status: 422,
      detail: err.message,
    };
  }

  if (err instanceof OAuthStateMismatch) {
    return {
      type: "/errors/oauth-state-mismatch",
      title: "Сеанс входу недійсний",
      status: 400,
      detail: err.message,
    };
  }

  if (err instanceof OAuthEmailNotVerified) {
    return {
      type: "/errors/oauth-email-not-verified",
      title: "Пошту не підтверджено",
      status: 403,
      detail: err.message,
    };
  }

  if (err instanceof AccountExistsWithPassword) {
    return {
      type: "/errors/account-exists-with-password",
      title: "Акаунт уже існує",
      status: 409,
      detail: err.message,
    };
  }

  if (err instanceof OAuthNotConfigured) {
    return {
      type: "/errors/oauth-not-configured",
      title: "Вхід через Google не налаштовано",
      status: 503,
      detail: err.message,
    };
  }

  if (err instanceof HttpException) {
    const status = err.getStatus();
    const body = err.getResponse();

    // Помилки модуля auth уже кидають тіло у форматі problem — віддаємо як є
    if (typeof body === "object" && body !== null && "type" in body && "title" in body) {
      const b = body as { type: unknown; title: unknown; detail?: unknown };
      return {
        type: String(b.type),
        title: String(b.title),
        status,
        detail: typeof b.detail === "string" ? b.detail : undefined,
      };
    }

    // Помилки самого Nest, напр. запит на неіснуючий маршрут
    return {
      type: status === 404 ? "/errors/not-found" : "about:blank",
      title: status === 404 ? "Ресурс не знайдено" : err.message,
      status,
      detail: err.message,
    };
  }

  // Усе інше — 500. Жодних деталей назовні: стектрейс іде лише в лог.
  return { type: "about:blank", title: "Внутрішня помилка сервера", status: 500 };
}
