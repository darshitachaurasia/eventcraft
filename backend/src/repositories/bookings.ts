import type { Prisma } from "../../prisma/generated/client.ts";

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

export function createBookingRepository() {
  return {
    create(
      tx: Prisma.TransactionClient,
      data: Prisma.BookingUncheckedCreateInput,
    ) {
      return tx.booking.create({ data, select: bookingDetails });
    },
  };
}
