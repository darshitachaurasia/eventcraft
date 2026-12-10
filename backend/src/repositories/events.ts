import { Prisma, type PrismaClient } from "../../prisma/generated/client.ts";

type NewEvent = Pick<
  Prisma.EventCreateInput,
  "code" | "name" | "venue" | "category" | "ticketPrice" | "availableSeats"
> & { startsAt: Date };

interface EventFilters {
  name?: string;
  venue?: string;
  category?: string;
  from?: Date;
  before?: Date;
  minPrice?: string;
  maxPrice?: string;
}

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
    listUpcoming(now: Date, filters: EventFilters = {}) {
      const where: Prisma.EventWhereInput = {
        startsAt: { gt: now, gte: filters.from, lt: filters.before },
      };
      if (filters.name)
        where.name = {
          contains: literalLike(filters.name),
          mode: "insensitive",
        };
      if (filters.venue)
        where.venue = {
          contains: literalLike(filters.venue),
          mode: "insensitive",
        };
      if (filters.category)
        where.category = {
          equals: literalLike(filters.category),
          mode: "insensitive",
        };
      if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
        where.ticketPrice = { gte: filters.minPrice, lte: filters.maxPrice };
      }

      return prisma.event.findMany({
        where,
        orderBy: [{ startsAt: "asc" }, { id: "asc" }],
      });
    },
  };
}

function literalLike(value: string) {
  return value.replaceAll(/[\\%_]/g, "\\$&");
}
