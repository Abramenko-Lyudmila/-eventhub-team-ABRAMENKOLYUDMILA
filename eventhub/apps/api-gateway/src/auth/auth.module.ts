import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { GoogleAuthController } from "./google-auth.controller";
import { GoogleService } from "./google.service";
import { JwtAuthGuard } from "./jwt-auth.guard";
import { TokensService } from "./tokens.service";

@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => {
        const secret = process.env.JWT_ACCESS_SECRET;
        if (!secret) {
          throw new Error("JWT_ACCESS_SECRET is not set");
        }
        const expiresIn = Number(process.env.JWT_ACCESS_TTL_SECONDS ?? 900);
        return {
          secret,
          signOptions: { expiresIn },
        };
      },
    }),
  ],
  controllers: [AuthController, GoogleAuthController],
  providers: [AuthService, TokensService, JwtAuthGuard, GoogleService],
  exports: [TokensService, JwtAuthGuard],
})
export class AuthModule {}
