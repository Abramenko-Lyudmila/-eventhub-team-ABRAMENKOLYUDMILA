import { config as loadDotenv } from "dotenv";
import { z } from "zod";

// Должно выполниться при импорте, раньше, чем Nest начнёт поднимать модули
loadDotenv();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().default(3000),
  WEB_ORIGIN: z.string().url().default("http://localhost:5173"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  DATABASE_URL: z.string().url(), // без значения по умолчанию
  PRISMA_LOG: z.enum(["query", "off"]).default("off"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const problems = parsed.error.issues
    .map((i) => `  ${i.path.join(".")}: ${i.message}`)
    .join("\n");
  console.error(`Некоректне оточення:\n${problems}`);
  process.exit(1);
}

export const env = parsed.data;
