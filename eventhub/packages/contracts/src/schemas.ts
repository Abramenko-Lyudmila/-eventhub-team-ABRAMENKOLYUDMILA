import { z } from "zod";

// UUID нашого домену — версії 7 (сортовані за часом).
// z.string().uuid() їх ВІДХИЛЯЄ: його регулярний вираз вимагає версію 1–5.
// Тому перевіряємо форму, а не версію.
const uuidLike = z
  .string()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    "Очікується ідентифікатор у форматі UUID",
  );

export const listEventsQuery = z.object({
  city: z.string().trim().min(1).optional(),
  from: z.string().date().optional(),
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type ListEventsQuery = z.infer<typeof listEventsQuery>;

export const eventIdParam = z.object({
  eventId: uuidLike,
});
export type EventIdParam = z.infer<typeof eventIdParam>;

const email = z.string().trim().toLowerCase().email().max(254);

export const registerBody = z.object({
  email,
  password: z.string().min(10).max(128),
});
export type RegisterBody = z.infer<typeof registerBody>;

export const loginBody = z.object({
  email,
  password: z.string().min(1).max(128),
});
export type LoginBody = z.infer<typeof loginBody>;

const moneyBody = z.object({
  amount: z.number().int().min(0).max(2_000_000_000),
  currency: z.enum(["UAH"]),
});

// organizerId тут свідомо немає: власник береться з токена, а зайві поля
// схема просто відкидає.
export const createEventBody = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
  startsAt: z.string().datetime({ offset: true }),
  minPrice: moneyBody,
  availableSeats: z.number().int().min(0).max(1_000_000),
  venueId: uuidLike,
});
export type CreateEventBody = z.infer<typeof createEventBody>;

export const updateEventBody = createEventBody
  .partial()
  .refine((b) => Object.keys(b).length > 0, {
    message: "Потрібно вказати хоча б одне поле",
  });
export type UpdateEventBody = z.infer<typeof updateEventBody>;
