import type {
  Booking,
  Prisma,
  PrismaClient,
} from "../../prisma/generated/client.ts";

const bookingDetails = {
  id: true,
  quantity: true,
  unitPrice: true,
  totalPrice: true,
  bookedAt: true,
  status: true,
  event: {
    select: {
      id: true,
      code: true,
      name: true,
      venue: true,
      category: true,
      startsAt: true,
    },
  },
} satisfies Prisma.BookingSelect;

export type BookingDetails = Prisma.BookingGetPayload<{
  select: typeof bookingDetails;
}>;

export function createBookingRepository(prisma: PrismaClient) {
  return {
    findEventId(tx: Prisma.TransactionClient, id: string) {
      return tx.booking.findUnique({
        where: { id },
        select: { eventId: true },
      });
    },
    async lockBooking(tx: Prisma.TransactionClient, id: string) {
      const [booking] = await tx.$queryRaw<
        Pick<Booking, "ownerId" | "quantity" | "status">[]
      >`
        SELECT owner_id AS "ownerId", quantity, status::text AS status
        FROM bookings WHERE id = ${id}::uuid FOR UPDATE
      `;
      return booking ?? null;
    },
    markCancelled(tx: Prisma.TransactionClient, id: string) {
      return tx.booking.update({
        where: { id },
        data: { status: "CANCELLED" },
        select: bookingDetails,
      });
    },
    listForOwner(ownerId: string) {
      return prisma.booking.findMany({
        where: { ownerId },
        orderBy: [{ bookedAt: "desc" }, { id: "desc" }],
        select: bookingDetails,
      });
    },
    create(
      tx: Prisma.TransactionClient,
      data: Prisma.BookingUncheckedCreateInput,
    ) {
      return tx.booking.create({ data, select: bookingDetails });
    },
  };
}
