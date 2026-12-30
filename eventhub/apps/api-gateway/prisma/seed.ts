/**
 * Ідемпотентні детерміновані сиди.
 *
 * Ідентифікатори, дати й ціни перших восьми подій збігаються з масивом
 * тижня 2, тому відповіді API лишаються тими самими. Фіксовані id обов'язкові:
 * саме за ними upsert знаходить рядки при повторному запуску.
 */
import "dotenv/config";
import { PrismaClient, SeatStatus } from "@prisma/client";

const prisma = new PrismaClient();

const VENUES = [
  { id: "018f2c1e-0000-7c3d-9e1f-2a5b6c7d8e00", name: "Філармонія", city: "Вінниця" },
  { id: "018f2c1e-0000-7c3d-9e1f-2a5b6c7d8e01", name: "Клуб «Підвал»", city: "Вінниця" },
  { id: "018f2c1e-0000-7c3d-9e1f-2a5b6c7d8e02", name: "Клуб «Склад»", city: "Львів" },
  { id: "018f2c1e-0000-7c3d-9e1f-2a5b6c7d8e03", name: "Органний зал", city: "Львів" },
  { id: "018f2c1e-0000-7c3d-9e1f-2a5b6c7d8e04", name: "Національний театр", city: "Київ" },
  { id: "018f2c1e-0000-7c3d-9e1f-2a5b6c7d8e05", name: "Джем-клуб «Контракт»", city: "Київ" },
  { id: "018f2c1e-0000-7c3d-9e1f-2a5b6c7d8e06", name: "Приморський бульвар", city: "Одеса" },
  { id: "018f2c1e-0000-7c3d-9e1f-2a5b6c7d8e07", name: "Оперний театр", city: "Одеса" },
  { id: "018f2c1e-0000-7c3d-9e1f-2a5b6c7d8e08", name: "Палац спорту", city: "Харків" },
];

const V = (n: number): string => VENUES[n]!.id;

/**
 * rows/perRow/sold — нумеровані місця: sold останніх місць мають статус SOLD.
 * capacity — подія без нумерованих місць (фестиваль): рядків у Seat немає.
 */
type Layout = { rows: number; perRow: number; sold: number } | { capacity: number };

interface EventSeed {
  id: string;
  title: string;
  description?: string;
  startsAt: string; // ISO з поясом
  minPriceCents: number;
  venue: string;
  layout: Layout;
}

const EVENTS: EventSeed[] = [
  {
    id: "018f2c1e-4a7b-7c3d-9e1f-2a5b6c7d8e9f",
    title: "Симфонічний вечір",
    description: "Програма з творів Лисенка та Дворжака",
    startsAt: "2026-10-12T19:00:00Z",
    minPriceCents: 25000,
    venue: V(0),
    layout: { rows: 10, perRow: 15, sold: 7 }, // вільних 143
  },
  {
    id: "018f2c1e-4a7b-7c3d-9e1f-2a5b6c7d8ea0",
    title: "Джазовий квартет",
    startsAt: "2026-10-19T20:00:00Z",
    minPriceCents: 18000,
    venue: V(1),
    layout: { rows: 4, perRow: 6, sold: 12 }, // вільних 12
  },
  {
    // навмисно той самий startsAt, що й у джазового квартету
    id: "018f2c1e-4a7b-7c3d-9e1f-2a5b6c7d8ea1",
    title: "Стендап-вечір",
    startsAt: "2026-10-19T20:00:00Z",
    minPriceCents: 20000,
    venue: V(2),
    layout: { capacity: 65 },
  },
  {
    id: "018f2c1e-4a7b-7c3d-9e1f-2a5b6c7d8ea2",
    title: "Концерт органної музики",
    startsAt: "2026-10-26T18:30:00Z",
    minPriceCents: 35000,
    venue: V(3),
    layout: { rows: 5, perRow: 12, sold: 0 }, // вільних 60
  },
  {
    id: "018f2c1e-4a7b-7c3d-9e1f-2a5b6c7d8ea3",
    title: "Лісова пісня",
    startsAt: "2026-11-02T17:00:00Z",
    minPriceCents: 40000,
    venue: V(4),
    layout: { capacity: 220 },
  },
  {
    id: "018f2c1e-4a7b-7c3d-9e1f-2a5b6c7d8ea4",
    title: "Фестиваль вуличної їжі",
    startsAt: "2026-11-07T11:00:00Z",
    minPriceCents: 5000,
    venue: V(6),
    layout: { capacity: 1000 },
  },
  {
    id: "018f2c1e-4a7b-7c3d-9e1f-2a5b6c7d8ea5",
    title: "Нічний джем",
    startsAt: "2026-11-14T21:00:00Z",
    minPriceCents: 15000,
    venue: V(5),
    layout: { capacity: 80 },
  },
  {
    id: "018f2c1e-4a7b-7c3d-9e1f-2a5b6c7d8ea6",
    title: "Лускунчик",
    startsAt: "2026-12-20T18:00:00Z",
    minPriceCents: 60000,
    venue: V(7),
    layout: { capacity: 300 },
  },
  {
    id: "018f2c1e-4a7b-7c3d-9e1f-2a5b6c7d8ea7",
    title: "Рок-вечір",
    startsAt: "2026-11-21T17:00:00Z",
    minPriceCents: 30000,
    venue: V(8),
    layout: { rows: 10, perRow: 20, sold: 20 }, // вільних 180
  },
  {
    id: "018f2c1e-4a7b-7c3d-9e1f-2a5b6c7d8ea8",
    title: "Різдвяний концерт",
    startsAt: "2026-12-25T17:00:00Z",
    minPriceCents: 22000,
    venue: V(0),
    layout: { rows: 6, perRow: 10, sold: 0 }, // вільних 60
  },
];

function availableSeats(layout: Layout): number {
  return "capacity" in layout ? layout.capacity : layout.rows * layout.perRow - layout.sold;
}

async function main(): Promise<void> {
  for (const v of VENUES) {
    await prisma.venue.upsert({
      where: { id: v.id },
      update: { name: v.name, city: v.city },
      create: v,
    });
  }

  for (const e of EVENTS) {
    const data = {
      title: e.title,
      description: e.description ?? null,
      startsAt: new Date(e.startsAt),
      minPriceCents: e.minPriceCents,
      currency: "UAH",
      availableSeats: availableSeats(e.layout),
      venueId: e.venue,
    };
    await prisma.event.upsert({
      where: { id: e.id },
      update: data,
      create: { id: e.id, ...data },
    });

    // Місця перестворюються повністю: простіше, ніж узгоджувати upsert,
    // і сид не залежить від того, що з ними робили попередні запуски.
    await prisma.seat.deleteMany({ where: { eventId: e.id } });

    const layout = e.layout;
    if ("rows" in layout) {
      const total = layout.rows * layout.perRow;
      const seats = [];
      for (let r = 0; r < layout.rows; r++) {
        for (let n = 1; n <= layout.perRow; n++) {
          const index = r * layout.perRow + (n - 1);
          seats.push({
            eventId: e.id,
            rowLabel: String.fromCharCode(65 + r),
            number: n,
            // передні ряди дорожчі; найдешевший ряд коштує рівно minPrice
            priceCents: e.minPriceCents + (layout.rows - 1 - r) * 5000,
            status: index >= total - layout.sold ? SeatStatus.SOLD : SeatStatus.FREE,
          });
        }
      }
      await prisma.seat.createMany({ data: seats });
    }
  }

  const [venues, events, seats] = await Promise.all([
    prisma.venue.count(),
    prisma.event.count(),
    prisma.seat.count(),
  ]);
  console.log(`Створено ${venues} майданчиків, ${events} подій, ${seats} місць`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
