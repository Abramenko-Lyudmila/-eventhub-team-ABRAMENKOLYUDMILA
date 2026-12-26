import { Inject, Injectable } from "@nestjs/common";
import { Role } from "@prisma/client";
import type { CreateEventBody, Event, UpdateEventBody } from "@eventhub/contracts";
import type { AuthUser } from "../common/authz/current-user.decorator";
import { EventNotFound, VenueNotFound } from "../common/problem/domain-errors";
import { OrganizerRepository, type OwnerScope } from "./organizer.repository";

// Хто що бачить — в одному місці
function scopeFor(user: AuthUser): OwnerScope {
  return user.role === Role.ADMIN ? undefined : { organizerId: user.id };
}

@Injectable()
export class OrganizerService {
  constructor(@Inject(OrganizerRepository) private readonly repo: OrganizerRepository) {}

  async list(user: AuthUser): Promise<{ items: Event[] }> {
    return { items: await this.repo.list(scopeFor(user)) };
  }

  async create(user: AuthUser, body: CreateEventBody): Promise<Event> {
    if (!(await this.repo.venueExists(body.venueId))) {
      throw new VenueNotFound(body.venueId); // 422: відсутнє значення в тілі, а не ресурс за адресою
    }
    // Власник — лише з токена, ніколи з тіла запиту
    return this.repo.create(user.id, body);
  }

  async update(user: AuthUser, eventId: string, body: UpdateEventBody): Promise<Event> {
    if (body.venueId !== undefined && !(await this.repo.venueExists(body.venueId))) {
      throw new VenueNotFound(body.venueId);
    }

    const count = await this.repo.update(eventId, scopeFor(user), body);
    // Неважливо, чи події немає взагалі, чи вона чужа: для цього користувача її не існує
    if (count === 0) throw new EventNotFound(eventId);

    const event = await this.repo.byId(eventId);
    if (!event) throw new EventNotFound(eventId);
    return event;
  }
}
