export abstract class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class EventNotFound extends DomainError {
  constructor(readonly eventId: string) {
    super(`Подію ${eventId} не знайдено`);
  }
}

export class InvalidCursor extends DomainError {
  constructor(readonly cursor: string) {
    super(`Некоректний курсор: ${cursor}`);
  }
}

export interface ValidationIssue {
  field: string;
  code: string;
  message: string;
}

export class RequestValidationFailed extends DomainError {
  constructor(readonly issues: ValidationIssue[]) {
    super("Запит не пройшов валідацію");
  }
}

// Не вошли в систему (401) — страховка для guard'ів і декораторів
export class Unauthenticated extends DomainError {
  constructor() {
    super("Необхідна автентифікація");
  }
}

// Увійшли, але ролі не дозволено (403)
export class Forbidden extends DomainError {
  constructor() {
    super("Недостатньо прав для цієї дії");
  }
}

// Майданчика, на який посилається тіло запиту, немає (422)
export class VenueNotFound extends DomainError {
  constructor(readonly venueId: string) {
    super(`Майданчик ${venueId} не знайдено`);
  }
}

// Вхід через Google
export class OAuthStateMismatch extends DomainError {
  constructor() {
    super("Сеанс входу недійсний або прострочений");
  }
}

export class OAuthEmailNotVerified extends DomainError {
  constructor() {
    super("Google не підтвердив пошту цього акаунта");
  }
}

export class AccountExistsWithPassword extends DomainError {
  constructor() {
    super("Ця пошта вже зареєстрована з паролем");
  }
}

export class OAuthNotConfigured extends DomainError {
  constructor() {
    super("Вхід через Google не налаштовано");
  }
}
