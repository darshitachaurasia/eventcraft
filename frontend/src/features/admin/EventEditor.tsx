import { useState, type FormEvent } from "react";
import { Button } from "../../components/ui/Button";
import { Feedback } from "../../components/ui/Feedback";
import { TextField } from "../../components/ui/TextField";
import type { EventDetails, EventRecord } from "../events/events-api";

const fields = [
  ["code", "Event code"],
  ["name", "Event name"],
  ["venue", "Venue"],
  ["category", "Category"],
  ["startsAt", "Start time (IST)"],
  ["ticketPrice", "Ticket price (₹)"],
] as const;
export type EventWrite =
  EventDetails | (EventDetails & { availableSeats: number });
export const integerLimit = 2_147_483_647;

function istInput(iso: string) {
  return new Date(Date.parse(iso) + 330 * 60_000).toISOString().slice(0, 23);
}

export function EventEditor({
  event,
  busy,
  onSave,
  onClose,
}: {
  event?: EventRecord;
  busy: boolean;
  onSave: (body: EventWrite) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<EventDetails>(() =>
    event
      ? {
          code: event.code,
          name: event.name,
          venue: event.venue,
          category: event.category,
          startsAt: istInput(event.startsAt),
          ticketPrice: event.ticketPrice,
        }
      : {
          code: "",
          name: "",
          venue: "",
          category: "",
          startsAt: "",
          ticketPrice: "",
        },
  );
  const [seats, setSeats] = useState("");
  const [error, setError] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const details = {
      code: draft.code.trim(),
      name: draft.name.trim(),
      venue: draft.venue.trim(),
      category: draft.category.trim(),
      startsAt: `${draft.startsAt}+05:30`,
      ticketPrice: draft.ticketPrice.trim(),
    };
    if (
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(details.code) ||
      details.code.length > 32 ||
      [details.name, details.venue, details.category].some(
        (value) => !value || value.length > 160,
      )
    ) {
      setError("Enter a valid event code, name, venue and category.");
      return;
    }
    if (!/^(?:0|[1-9][0-9]{0,9})(?:\.[0-9]{1,2})?$/.test(details.ticketPrice)) {
      setError("Enter a non-negative price with up to two decimal places.");
      return;
    }
    const instant = Date.parse(details.startsAt);
    if (
      !Number.isFinite(instant) ||
      (instant <= Date.now() && instant !== Date.parse(event?.startsAt ?? ""))
    ) {
      setError("Choose a future start date and time.");
      return;
    }
    if (!event && (!/^[0-9]+$/.test(seats) || Number(seats) > integerLimit)) {
      setError("Enter an initial seat count from 0 to 2,147,483,647.");
      return;
    }
    setError("");
    onSave(event ? details : { ...details, availableSeats: Number(seats) });
  }
  return (
    <form
      onSubmit={submit}
      noValidate
      className="grid content-start gap-4 rounded-card border border-divider bg-surface p-5"
    >
      <h2>{event ? "Edit event" : "Create event"}</h2>
      {fields.map(([field, label]) => (
        <TextField
          key={field}
          label={label}
          type={field === "startsAt" ? "datetime-local" : "text"}
          step={field === "startsAt" ? "0.001" : undefined}
          inputMode={field === "ticketPrice" ? "decimal" : undefined}
          required
          disabled={busy}
          value={draft[field]}
          onChange={(e) =>
            setDraft({ ...draft, [field]: e.currentTarget.value })
          }
        />
      ))}
      {!event && (
        <TextField
          label="Initial seats"
          type="number"
          min={0}
          max={integerLimit}
          step={1}
          required
          disabled={busy}
          value={seats}
          onChange={(e) => setSeats(e.currentTarget.value)}
        />
      )}
      {error && <Feedback tone="error">{error}</Feedback>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" pending={busy}>
          {event ? "Save changes" : "Create event"}
        </Button>
        {event && (
          <Button variant="secondary" disabled={busy} onClick={onClose}>
            Cancel edit
          </Button>
        )}
      </div>
    </form>
  );
}
