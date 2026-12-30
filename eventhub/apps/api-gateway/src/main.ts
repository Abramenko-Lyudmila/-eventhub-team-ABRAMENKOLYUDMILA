import "reflect-metadata";
import { env } from "./config/env"; // першим: завантажує .env і перевіряє оточення
import cookieParser from "cookie-parser";
import { NestFactory } from "@nestjs/core";
import { Logger } from "nestjs-pino";
import { AppModule } from "./app.module";
import { ZodValidationPipe } from "./common/validation/zod-validation.pipe";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const logger = app.get(Logger);
  app.useLogger(logger);

  app.use(cookieParser());
  app.useGlobalPipes(new ZodValidationPipe());

  app.enableCors({
    origin: env.WEB_ORIGIN,
    credentials: true,
    exposedHeaders: ["x-request-id"],
  });

  await app.listen(env.PORT);

  logger.log(`api-gateway слухає http://localhost:${env.PORT}`, "Bootstrap");
}

void bootstrap();
