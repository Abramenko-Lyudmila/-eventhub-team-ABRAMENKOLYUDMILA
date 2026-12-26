import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { Role } from "@prisma/client";
import type { Event } from "@eventhub/contracts";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { CurrentUser, type AuthUser } from "../common/authz/current-user.decorator";
import { Roles } from "../common/authz/roles.decorator";
import { RolesGuard } from "../common/authz/roles.guard";
import { EventIdParamDto } from "../catalog/catalog.dto";
import { CreateEventBodyDto, UpdateEventBodyDto } from "./organizer.dto";
import { OrganizerService } from "./organizer.service";

// Рівні 1 і 2 — декларативно, один раз на всі методи.
// Порядок guard'ів важливий: роль читається з request.user, який кладе JwtAuthGuard.
@Controller("organizer/events")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ORGANIZER, Role.ADMIN)
export class OrganizerController {
  constructor(@Inject(OrganizerService) private readonly organizer: OrganizerService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<{ items: Event[] }> {
    return this.organizer.list(user);
  }

  @Post()
  @HttpCode(201)
  create(@CurrentUser() user: AuthUser, @Body() body: CreateEventBodyDto): Promise<Event> {
    return this.organizer.create(user, body);
  }

  @Patch(":eventId")
  update(
    @CurrentUser() user: AuthUser,
    @Param() params: EventIdParamDto,
    @Body() body: UpdateEventBodyDto,
  ): Promise<Event> {
    return this.organizer.update(user, params.eventId, body);
  }
}
