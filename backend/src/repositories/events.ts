import {
  Prisma,
  type Event,
  type PrismaClient,
} from "../../prisma/generated/client.ts";

type EventDetails = Pick<
  Prisma.EventCreateInput,
  "code" | "name" | "venue" | "category" | "ticketPrice"
> & { startsAt: Date };
type NewEvent = EventDetails & Pick<Prisma.EventCreateInput, "availableSeats">;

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
    create(data: NewEvent) {
      return writeWithUniqueCode(
        prisma.event.create({
          data: { ...metadata(data), availableSeats: data.availableSeats },
        }),
      );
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
    transaction<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>) {
      return prisma.$transaction(operation, {
        isolationLevel: "ReadCommitted",
      });
    },
    async lockEvent(tx: Prisma.TransactionClient, id: string) {
      const [event] = await tx.$queryRaw<
        Pick<Event, "startsAt" | "availableSeats" | "ticketPrice">[]
      >`
        SELECT starts_at AS "startsAt", available_seats AS "availableSeats", ticket_price AS "ticketPrice"
        FROM events WHERE id = ${id}::uuid FOR UPDATE
      `;
      return event ?? null;
    },
    changeAvailableSeats(
      tx: Prisma.TransactionClient,
      id: string,
      delta: number,
    ) {
      return tx.event.update({
        where: { id },
        data: { availableSeats: { increment: delta } },
      });
    },
    update(tx: Prisma.TransactionClient, id: string, data: EventDetails) {
      return writeWithUniqueCode(
        tx.event.update({ where: { id }, data: metadata(data) }),
      );
    },
    async hasBookingHistory(tx: Prisma.TransactionClient, eventId: string) {
      return Boolean(
        await tx.booking.findFirst({
          where: { eventId },
          select: { id: true },
        }),
      );
    },
    async countConfirmedSeats(tx: Prisma.TransactionClient, eventId: string) {
      const [result] = await tx.$queryRaw<{ quantity: bigint }[]>`
        SELECT COALESCE(SUM(quantity), 0) AS quantity
        FROM bookings WHERE event_id = ${eventId}::uuid AND status = 'CONFIRMED'
      `;
      return result.quantity;
    },
    async remove(tx: Prisma.TransactionClient, id: string) {
      try {
        await tx.event.delete({ where: { id } });
        return true;
      } catch (error) {
        if (isPrismaError(error, "P2003")) return false;
        throw error;
      }
    },
  };
}

function metadata({
  code,
  name,
  venue,
  category,
  startsAt,
  ticketPrice,
}: EventDetails) {
  return { code, name, venue, category, startsAt, ticketPrice };
}

async function writeWithUniqueCode(operation: PromiseLike<Event>) {
  try {
    return await operation;
  } catch (error) {
    if (isPrismaError(error, "P2002")) return null;
    throw error;
  }
}

function isPrismaError(error: unknown, code: string) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === code
  );
}

function literalLike(value: string) {
  return value.replaceAll(/[\\%_]/g, "\\$&");
}
