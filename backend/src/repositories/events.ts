import { Prisma, type PrismaClient } from "../../prisma/generated/client.ts";

type NewEvent = Pick<
  Prisma.EventCreateInput,
  "code" | "name" | "venue" | "category" | "ticketPrice" | "availableSeats"
> & { startsAt: Date };

export function createEventRepository(prisma: PrismaClient) {
  return {
    async create(data: NewEvent) {
      try {
        return await prisma.event.create({ data });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2002"
        ) {
          return null;
        }
        throw error;
      }
    },
    listUpcoming(now: Date) {
      return prisma.event.findMany({
        where: { startsAt: { gt: now } },
        orderBy: [{ startsAt: "asc" }, { id: "asc" }],
      });
    },
  };
}
