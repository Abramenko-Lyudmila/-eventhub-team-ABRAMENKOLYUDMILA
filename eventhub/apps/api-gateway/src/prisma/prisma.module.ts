import { Global, Module } from "@nestjs/common";
import { PrismaService } from "./prisma.service";

// @Global — одне з небагатьох виправданих застосувань: БД потрібна всюди.
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
