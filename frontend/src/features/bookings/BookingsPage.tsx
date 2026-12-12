import { useMutation, useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Link } from "react-router";
import emptyArt from "../../assets/illustrations/empty-bookings.svg";
import { Button } from "../../components/ui/Button";
import { Feedback, StatusBadge } from "../../components/ui/Feedback";
import { Modal } from "../../components/ui/Modal";
import type { EventRecord } from "../events/events-api";
import { useDeadlineClock } from "../../hooks/useDeadlineClock";
import { errorMessage } from "../../services/api";
import { useSessionData } from "../../services/session-data";
import { eventDateLabel, priceLabel } from "../../utils/presentation";

export interface BookingRecord {
  id: string;
  quantity: number;
  unitPrice: string;
  totalPrice: string;
  bookedAt: string;
  status: "CONFIRMED" | "CANCELLED";
  event: Omit<EventRecord, "ticketPrice" | "availableSeats">;
}

export function BookingsPage() {
  const { key, request, refresh } = useSessionData();
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState(false);
  const inFlight = useRef(false);
  const query = useQuery({
    queryKey: [...key, "bookings"],
    queryFn: ({ signal }) =>
      request<{ bookings: BookingRecord[] }>("/api/bookings/me", { signal }),
  });
  const bookings = query.data?.bookings ?? [];
  const now = useDeadlineClock(bookings.map(({ event }) => event.startsAt));
  const item = bookings.find(({ id }) => selected === id);
  const eligible =
    item?.status === "CONFIRMED" && Date.parse(item.event.startsAt) > now;
  const cancellation = useMutation({
    mutationFn: (id: string) =>
      request<{ booking: BookingRecord }>(`/api/bookings/${id}/cancel`, {
        method: "POST",
      }),
    onSuccess: async () => {
      setNotice(true);
      setSelected(null);
      await refresh();
    },
    onError: async () => {
      await refresh();
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });

  return (
    <div className="grid gap-5">
      <section className="ec-hero !m-0">
        <h1>My bookings</h1>
        <p>See your tickets and manage upcoming bookings.</p>
      </section>
      {notice && <Feedback tone="success">Booking cancelled.</Feedback>}
      {query.isPending ? (
        <p role="status">Loading bookings…</p>
      ) : query.isError ? (
        <Feedback tone="error">
          {errorMessage(query.error)}{" "}
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Retry loading
          </Button>
        </Feedback>
      ) : bookings.length === 0 ? (
        <section className="ec-bookings-empty">
          <img src={emptyArt} alt="" />
          <h2>No bookings yet</h2>
          <p>Your tickets will appear here after you book.</p>
          <Link to="/events" className="ec-button mt-4">
            Browse events
          </Link>
        </section>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {bookings.map((booking) => (
            <article
              key={booking.id}
              className="grid content-start gap-3 rounded-card border border-divider bg-surface p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2>{booking.event.name}</h2>
                <StatusBadge
                  status={
                    booking.status === "CONFIRMED" ? "confirmed" : "cancelled"
                  }
                />
              </div>
              <p>
                {booking.event.venue} ·{" "}
                <time dateTime={booking.event.startsAt}>
                  {eventDateLabel(booking.event.startsAt)}
                </time>
              </p>
              <p>
                {booking.quantity}{" "}
                {booking.quantity === 1 ? "ticket" : "tickets"} ·{" "}
                <strong>{priceLabel(booking.totalPrice)}</strong> total
              </p>
              <p className="text-sm text-muted">
                Booked{" "}
                <time dateTime={booking.bookedAt}>
                  {eventDateLabel(booking.bookedAt)}
                </time>
              </p>
              {booking.status === "CONFIRMED" &&
                Date.parse(booking.event.startsAt) > now && (
                  <Button
                    className="justify-self-start"
                    variant="secondary"
                    onClick={() => {
                      cancellation.reset();
                      setNotice(false);
                      setSelected(booking.id);
                    }}
                  >
                    Cancel booking
                  </Button>
                )}
            </article>
          ))}
        </div>
      )}
      <Modal
        open={selected !== null}
        title={
          item ? `Cancel booking for ${item.event.name}?` : "Cancel booking?"
        }
        busy={cancellation.isPending}
        onClose={() => setSelected(null)}
      >
        <div className="mt-4 grid gap-4">
          <p>
            {item
              ? `This returns ${item.quantity} ${item.quantity === 1 ? "ticket" : "tickets"} to availability.`
              : "This booking is no longer available."}
          </p>
          {cancellation.error && (
            <Feedback tone="error">{errorMessage(cancellation.error)}</Feedback>
          )}
          <div className="ec-dialog-actions">
            <Button
              variant="secondary"
              disabled={cancellation.isPending}
              onClick={() => setSelected(null)}
            >
              Keep booking
            </Button>
            <Button
              pending={cancellation.isPending}
              disabled={!eligible}
              onClick={() => {
                if (
                  !item ||
                  !eligible ||
                  Date.parse(item.event.startsAt) <= Date.now() ||
                  inFlight.current
                )
                  return;
                inFlight.current = true;
                cancellation.mutate(item.id);
              }}
            >
              Confirm cancellation
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
