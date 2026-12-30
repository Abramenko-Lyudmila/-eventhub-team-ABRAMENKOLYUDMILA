import { Injectable } from "@nestjs/common";
import type { Event } from "@eventhub/contracts";
import type { Event as EventRow, Prisma, Venue } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

export interface FindParams {
  city?: string;
  from?: string;
  after?: { startsAt: string; id: string };
  limit: number;
}

type Row = EventRow & { venue: Venue };

@Injectable()
export class EventRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find(params: FindParams): Promise<Event[]> {
    const where: Prisma.EventWhereInput = {};

    if (params.city) {
      // регістр порівнює база, а не застосунок
      where.venue = { city: { equals: params.city, mode: "insensitive" } };
    }
    if (params.from) {
      where.startsAt = { gte: new Date(`${params.from}T00:00:00Z`) };
    }
    if (params.after) {
      // той самий предикат курсора, що був для масиву:
      // або дата більша, або дата та сама, а id більший
      const ts = new Date(params.after.startsAt);
      where.OR = [
        { startsAt: { gt: ts } },
        { startsAt: ts, id: { gt: params.after.id } },
      ];
    }

    const rows = await this.prisma.event.findMany({
      where,
      // порядок збігається з індексом @@index([startsAt, id])
      orderBy: [{ startsAt: "asc" }, { id: "asc" }],
      // на один рядок більше, ніж просили: так сервіс бачить, чи є наступна сторінка
      take: params.limit + 1,
      // один запит замість 1 + N
      include: { venue: true },
    });

    return rows.map(toEvent);
  }

  async byId(id: string): Promise<Event | undefined> {
    const row = await this.prisma.event.findUnique({
      where: { id },
      include: { venue: true },
    });
    return row ? toEvent(row) : undefined;
  }
}

// Рядок таблиці не є об'єктом домену: дві колонки грошей стають Money,
// Date стає ISO-рядком, а Char(3) доповнюється пробілами, тому trim().
export function toEvent(row: Row): Event {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? undefined,
    startsAt: row.startsAt.toISOString(),
    venue: { id: row.venue.id, name: row.venue.name, city: row.venue.city },
    minPrice: {
      amount: row.minPriceCents,
      currency: row.currency.trim() as "UAH",
    },
    availableSeats: row.availableSeats,
  };
}
