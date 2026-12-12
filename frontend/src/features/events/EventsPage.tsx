import { useMutation } from "@tanstack/react-query";
import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import jazz from "../../assets/illustrations/jazz.svg";
import { Button } from "../../components/ui/Button";
import { EmptyState, Feedback } from "../../components/ui/Feedback";
import { Modal } from "../../components/ui/Modal";
import { TextField } from "../../components/ui/TextField";
import { useDeadlineClock } from "../../hooks/useDeadlineClock";
import { errorMessage, outcomeIsUncertain } from "../../services/api";
import { useSessionData } from "../../services/session-data";
import {
  eventDateLabel,
  hasStarted,
  priceLabel,
} from "../../utils/presentation";
import { useSession } from "../auth/session";
import { EventCard } from "./EventCard";
import { filterFields, useEvents, type EventFilters } from "./events-api";

export function EventsPage() {
  const { eventFilters: filters, setEventFilters: setFilters } = useSession();
  const [draft, setDraft] = useState<EventFilters>(filters);
  const nameInput = useRef<HTMLInputElement>(null);
  const hasFilters = Object.keys(filters).length > 0;

  function clearFilters() {
    setDraft({});
    setFilters({});
    nameInput.current?.focus();
  }
  const [selected, setSelected] = useState<string | null>(null);
  const [quantity, setQuantity] = useState("1");
  const [receipt, setReceipt] = useState<{
    quantity: number;
    totalPrice: string;
  } | null>(null);
  const [uncertainIds, setUncertainIds] = useState<string[]>([]);
  const inFlight = useRef(false);
  const { request, refresh } = useSessionData();
  const query = useEvents(filters);
  const events = query.data?.events ?? [];
  const now = useDeadlineClock(events.map((event) => event.startsAt));
  const event = events.find(({ id }) => id === selected);
  const tickets = Number(quantity);
  const validQuantity =
    /^[0-9]+$/.test(quantity) &&
    Number.isSafeInteger(tickets) &&
    tickets >= 1 &&
    tickets <= (event?.availableSeats ?? 0);
  const eligible = event && Date.parse(event.startsAt) > now && validQuantity;
  const uncertain = selected !== null && uncertainIds.includes(selected);

  const booking = useMutation({
    mutationFn: ({ id, tickets }: { id: string; tickets: number }) =>
      request<{ booking: { quantity: number; totalPrice: string } }>(
        `/api/events/${id}/book`,
        { method: "POST", body: { tickets } },
      ),
    onSuccess: async ({ booking }) => {
      setReceipt(booking);
      setSelected(null);
      await refresh();
    },
    onError: async (error, { id }) => {
      if (outcomeIsUncertain(error)) setUncertainIds((ids) => [...ids, id]);
      await refresh();
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });

  function confirm(submission: FormEvent<HTMLFormElement>) {
    submission.preventDefault();
    if (
      !event ||
      !eligible ||
      hasStarted(event.startsAt) ||
      uncertain ||
      inFlight.current
    )
      return;
    inFlight.current = true;
    booking.mutate({ id: event.id, tickets });
  }

  return (
    <div className="grid gap-6">
      <section className="ec-hero !m-0">
        <h1>Upcoming events</h1>
        <p>Find a live event and reserve your seats.</p>
      </section>
      <form
        className="grid gap-4 rounded-card border border-divider bg-surface p-4 sm:p-6"
        aria-label="Event filters"
        onSubmit={(e) => {
          e.preventDefault();
          const applied: EventFilters = {};
          for (const [field] of filterFields) {
            const value = draft[field]?.trim();
            if (value) applied[field] = value;
          }
          setFilters(applied);
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filterFields.map(([key, label, type]) => (
            <TextField
              key={key}
              ref={key === "name" ? nameInput : undefined}
              label={label}
              type={type}
              inputMode={key.endsWith("Price") ? "decimal" : undefined}
              value={draft[key] ?? ""}
              onChange={(e) =>
                setDraft({ ...draft, [key]: e.currentTarget.value })
              }
            />
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit">Apply filters</Button>
          <Button variant="secondary" onClick={clearFilters}>
            Clear filters
          </Button>
        </div>
      </form>
      {receipt && (
        <Feedback tone="success">
          <span>
            {receipt.quantity} {receipt.quantity === 1 ? "ticket" : "tickets"}{" "}
            booked.
          </span>{" "}
          <span>Booking total {priceLabel(receipt.totalPrice)}.</span>{" "}
          <Link className="ec-link" to="/bookings">
            View My bookings
          </Link>
        </Feedback>
      )}
      {query.isPending ? (
        <p role="status">Loading events…</p>
      ) : query.isError ? (
        <Feedback tone="error">
          {errorMessage(query.error)}{" "}
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Retry loading
          </Button>
        </Feedback>
      ) : events.length === 0 ? (
        hasFilters ? (
          <EmptyState
            title="No matching events"
            action={
              <Button variant="secondary" onClick={clearFilters}>
                Reset search
              </Button>
            }
          >
            No events match the applied filters.
          </EmptyState>
        ) : (
          <EmptyState title="No upcoming events">
            Check back for new events.
          </EmptyState>
        )
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {events.map((item) => (
            <EventCard
              key={item.id}
              {...item}
              dateLabel={eventDateLabel(item.startsAt)}
              priceLabel={priceLabel(item.ticketPrice)}
              artwork={
                item.category.toLowerCase() === "concert"
                  ? { src: jazz, alt: "" }
                  : undefined
              }
              started={Date.parse(item.startsAt) <= now}
              onBook={() => {
                booking.reset();
                setQuantity("1");
                setReceipt(null);
                setSelected(item.id);
              }}
            />
          ))}
        </div>
      )}
      <Modal
        open={selected !== null}
        title={event ? `Book ${event.name}` : "Book tickets"}
        busy={booking.isPending}
        onClose={() => setSelected(null)}
      >
        <form onSubmit={confirm} noValidate className="mt-4 grid gap-4">
          {event ? (
            <>
              <p>
                {event.availableSeats} available ·{" "}
                {priceLabel(event.ticketPrice)} per ticket
              </p>
              <TextField
                label="Ticket quantity"
                type="number"
                min={1}
                max={event.availableSeats}
                step={1}
                disabled={booking.isPending || uncertain}
                value={quantity}
                onChange={(e) => setQuantity(e.currentTarget.value)}
              />
              {validQuantity && (
                <p>
                  Total{" "}
                  <strong>{priceLabel(event.ticketPrice, tickets)}</strong>
                </p>
              )}
            </>
          ) : (
            <p>This event is no longer available in these results.</p>
          )}
          {uncertain ? (
            <Feedback tone="error">
              We could not confirm the outcome.{" "}
              <Link className="ec-link" to="/bookings">
                Check My bookings
              </Link>{" "}
              before attempting another purchase.
            </Feedback>
          ) : (
            booking.error && (
              <Feedback tone="error">{errorMessage(booking.error)}</Feedback>
            )
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="secondary"
              disabled={booking.isPending}
              onClick={() => setSelected(null)}
            >
              Close
            </Button>
            <Button
              type="submit"
              pending={booking.isPending}
              disabled={!eligible || uncertain}
            >
              Confirm booking
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
