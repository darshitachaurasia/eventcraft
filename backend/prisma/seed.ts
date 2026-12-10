import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/client.ts";
import { localDatabaseUrl } from "./local-target.ts";

if (process.env.NODE_ENV !== "development") {
  throw new Error("Seeding requires NODE_ENV=development.");
}

const connectionString = localDatabaseUrl("dev", process.env.DATABASE_URL);
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

try {
  const result = await prisma.event.createMany({
    skipDuplicates: true,
    data: [
      {
        id: "6ad970ec-bcb6-4f62-9692-6dcb018cc45b",
        code: "DEV-JAZZ",
        name: "Evening Jazz",
        venue: "Riverside Hall",
        category: "Concert",
        startsAt: new Date("2035-03-15T13:30:00.000Z"),
        ticketPrice: "1250.00",
        availableSeats: 60,
      },
      {
        id: "d279c003-0693-436c-ab26-34cc8b31728e",
        code: "DEV-THEATRE",
        name: "The Lantern Room",
        venue: "Studio Theatre",
        category: "Theatre",
        startsAt: new Date("2035-03-22T13:30:00.000Z"),
        ticketPrice: "850.00",
        availableSeats: 0,
      },
      {
        id: "5902648e-c3ea-4207-93ec-c0876149e3c4",
        code: "DEV-PAST",
        name: "City Running Meet",
        venue: "North Park",
        category: "Sports",
        startsAt: new Date("2024-03-10T01:30:00.000Z"),
        ticketPrice: "0.00",
        availableSeats: 15,
      },
    ],
  });
  console.info(`Inserted ${result.count} development events.`);
} finally {
  await prisma.$disconnect();
}
