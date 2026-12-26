import { Inject, Injectable } from "@nestjs/common";
import type { CreateEventBody, Event, UpdateEventBody } from "@eventhub/contracts";
import type { Prisma } from "@prisma/client";
import { toEvent } from "../catalog/event.repository";
import { PrismaService } from "../prisma/prisma.service";

// undefined — «без обмеження» (адміністратор);
// об'єкт — лише події цього організатора.
export type OwnerScope = { organizerId: string } | undefined;

// Рядок таблиці ≠ об'єкт домену: Money розкладається на дві колонки, ISO-рядок стає Date.
function toColumns(b: UpdateEventBody): Prisma.EventUncheckedUpdateManyInput {
  return {
    ...(b.title !== undefined ? { title: b.title } : {}),
    ...(b.description !== undefined ? { description: b.description } : {}),
    ...(b.startsAt !== undefined ? { startsAt: new Date(b.startsAt) } : {}),
    ...(b.minPrice !== undefined
      ? { minPriceCents: b.minPrice.amount, currency: b.minPrice.currency }
      : {}),
    ...(b.availableSeats !== undefined ? { availableSeats: b.availableSeats } : {}),
    ...(b.venueId !== undefined ? { venueId: b.venueId } : {}),
  };
}

@Injectable()
export class OrganizerRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(scope: OwnerScope): Promise<Event[]> {
    const rows = await this.prisma.event.findMany({
      where: scope ? { organizerId: scope.organizerId } : {},
      orderBy: [{ startsAt: "asc" }, { id: "asc" }],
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

  async venueExists(id: string): Promise<boolean> {
    return (await this.prisma.venue.count({ where: { id } })) > 0;
  }

  async create(organizerId: string, body: CreateEventBody): Promise<Event> {
    const row = await this.prisma.event.create({
      data: {
        title: body.title,
        description: body.description ?? null,
        startsAt: new Date(body.startsAt),
        minPriceCents: body.minPrice.amount,
        currency: body.minPrice.currency,
        availableSeats: body.availableSeats,
        venueId: body.venueId,
        organizerId,
      },
      include: { venue: true },
    });
    return toEvent(row);
  }

  // Рівень 3: власник — в умові WHERE того самого запиту, а не окремою
  // перевіркою після читання. Чужа подія для бази просто не існує.
  // Нуль змінених рядків — «такої події для вас немає».
  async update(eventId: string, scope: OwnerScope, body: UpdateEventBody): Promise<number> {
    const { count } = await this.prisma.event.updateMany({
      where: scope ? { id: eventId, organizerId: scope.organizerId } : { id: eventId },
      data: toColumns(body),
    });
    return count;
  }
}
