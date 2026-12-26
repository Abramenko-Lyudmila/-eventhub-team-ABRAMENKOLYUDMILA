import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { OrganizerController } from "./organizer.controller";
import { OrganizerRepository } from "./organizer.repository";
import { OrganizerService } from "./organizer.service";

@Module({
  imports: [AuthModule], // JwtAuthGuard потребує TokensService
  controllers: [OrganizerController],
  providers: [OrganizerService, OrganizerRepository],
})
export class OrganizerModule {}
