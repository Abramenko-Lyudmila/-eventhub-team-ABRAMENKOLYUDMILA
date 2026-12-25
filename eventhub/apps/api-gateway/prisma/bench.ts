/**
 * db:bench — створює 100 000 тестових подій для вимірювань.
 *   pnpm --filter @eventhub/api-gateway db:bench
 *   pnpm --filter @eventhub/api-gateway db:bench -- --clean   (прибрати)
 * Усі тестові події мають префікс "BENCH " у назві — за ним їх і видаляємо.
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const TOTAL = 100_000;
const BATCH = 5_000;
const PREFIX = "BENCH ";

async function clean() {
  const { count } = await prisma.event.deleteMany({ where: { title: { startsWith: PREFIX } } });
  console.log(`Видалено ${count} тестових подій`);
}

async function fill() {
  const venue = await prisma.venue.findFirst({ orderBy: { id: "asc" } });
  if (!venue) throw new Error("Немає жодного майданчика — спочатку виконайте db:seed");

  const t0 = Date.now();
  const base = Date.UTC(2027, 0, 1);
  let created = 0;
  while (created < TOTAL) {
    const size = Math.min(BATCH, TOTAL - created);
    const data = Array.from({ length: size }, (_, k) => {
      const i = created + k;
      return {
        title: `${PREFIX}${i}`,
        startsAt: new Date(base + Math.floor(Math.random() * 365 * 24 * 3600) * 1000),
        minPriceCents: 10000 + (i % 100) * 100,
        currency: "UAH",
        availableSeats: 100,
        venueId: venue.id,
      };
    });
    await prisma.event.createMany({ data });
    created += size;
    console.log(`Створено ${created} з ${TOTAL}`);
  }
  console.log(`Готово за ${((Date.now() - t0) / 1000).toFixed(1)} с`);
}

(process.argv.includes("--clean") ? clean() : fill())
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
