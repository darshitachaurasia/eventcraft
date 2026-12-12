import { useMutation } from "@tanstack/react-query";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "../../components/ui/Button";
import { EmptyState, Feedback } from "../../components/ui/Feedback";
import { Modal } from "../../components/ui/Modal";
import { TextField } from "../../components/ui/TextField";
import { errorMessage } from "../../services/api";
import { useSessionData } from "../../services/session-data";
import { eventDateLabel, priceLabel } from "../../utils/presentation";
import { useEvents, type EventRecord } from "../events/events-api";
import { EventEditor, integerLimit, type EventWrite } from "./EventEditor";

type Action =
  | { kind: "create"; body: EventWrite }
  | { kind: "edit"; id: string; body: EventWrite }
  | { kind: "seats"; id: string; seats: number }
  | { kind: "delete"; id: string };

export function AdminPage() {
  const { request, refresh } = useSessionData();
  const query = useEvents();
  const [editing, setEditing] = useState<EventRecord>();
  const [version, setVersion] = useState(0);
  const [dialog, setDialog] = useState<{
    kind: "seats" | "delete";
    event: EventRecord;
  }>();
  const [seats, setSeats] = useState("");
  const [notice, setNotice] = useState("");
  const inFlight = useRef(false);

  const save = useMutation({
    mutationFn: (action: Action) => {
      if (action.kind === "create")
        return request("/api/events", { method: "POST", body: action.body });
      if (action.kind === "edit")
        return request(`/api/events/${action.id}`, {
          method: "PUT",
          body: action.body,
        });
      if (action.kind === "delete")
        return request(`/api/events/${action.id}`, { method: "DELETE" });
      return request(`/api/events/${action.id}/add-seats`, {
        method: "POST",
        body: { seats: action.seats },
      });
    },
    onSuccess: async (_result, action) => {
      setNotice(
        {
          create: "Event created.",
          edit: "Event updated.",
          seats: "Seats added.",
          delete: "Event deleted.",
        }[action.kind],
      );
      if (action.kind === "create" || action.kind === "edit") {
        setEditing(undefined);
        setVersion((value) => value + 1);
      } else {
        if (action.kind === "delete" && editing?.id === action.id)
          setEditing(undefined);
        setDialog(undefined);
      }
      await refresh();
    },
    onError: async () => {
      await refresh();
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });

  function submit(action: Action) {
    if (inFlight.current) return;
    inFlight.current = true;
    setNotice("");
    save.mutate(action);
  }

  function choose(kind: "seats" | "delete", event: EventRecord) {
    save.reset();
    setSeats("");
    setDialog({ kind, event });
  }

  const validSeats =
    /^[0-9]+$/.test(seats) &&
    Number(seats) >= 1 &&
    Number(seats) <= integerLimit;
  function submitDialog(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (dialog?.kind === "delete")
      submit({ kind: "delete", id: dialog.event.id });
    if (dialog?.kind === "seats" && validSeats)
      submit({ kind: "seats", id: dialog.event.id, seats: Number(seats) });
  }

  return (
    <div className="grid gap-6">
      <section className="ec-hero !m-0">
        <h1>Manage events</h1>
        <p>
          Create events and manage the details and inventory of upcoming events.
        </p>
      </section>
      {notice && <Feedback tone="success">{notice}</Feedback>}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <EventEditor
          key={editing?.id ?? version}
          event={editing}
          busy={save.isPending}
          saveError={
            save.error &&
            !dialog &&
            (save.variables?.kind === "create" ||
              save.variables?.kind === "edit")
              ? errorMessage(save.error)
              : undefined
          }
          onSave={(body) =>
            submit(
              editing
                ? { kind: "edit", id: editing.id, body }
                : { kind: "create", body },
            )
          }
          onClose={() => {
            save.reset();
            setEditing(undefined);
          }}
        />
        <section className="grid gap-3" aria-labelledby="managed-events">
          <h2 id="managed-events">Upcoming events</h2>
          {query.isPending ? (
            <p role="status">Loading events…</p>
          ) : query.isError ? (
            <Feedback tone="error">{errorMessage(query.error)}</Feedback>
          ) : !query.data.events.length ? (
            <EmptyState title="No upcoming events">
              New events will appear here.
            </EmptyState>
          ) : (
            query.data.events.map((item) => (
              <article
                key={item.id}
                className="grid gap-3 rounded-card border border-divider bg-surface p-4"
              >
                <h3>{item.name}</h3>
                <p className="text-sm text-muted">
                  {item.code} · {item.venue} ·{" "}
                  <time dateTime={item.startsAt}>
                    {eventDateLabel(item.startsAt)}
                  </time>
                </p>
                <p>
                  {priceLabel(item.ticketPrice)} · {item.availableSeats} seats
                  available
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    disabled={save.isPending}
                    onClick={() => {
                      save.reset();
                      setEditing(item);
                      document.getElementById("main")?.focus();
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={save.isPending}
                    onClick={() => choose("seats", item)}
                  >
                    Add seats
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={save.isPending}
                    onClick={() => choose("delete", item)}
                  >
                    Delete
                  </Button>
                </div>
              </article>
            ))
          )}
        </section>
      </div>
      <Modal
        open={dialog !== undefined}
        busy={save.isPending}
        title={
          dialog?.kind === "delete"
            ? `Delete ${dialog.event.name}?`
            : "Add seats"
        }
        onClose={() => setDialog(undefined)}
      >
        <form className="mt-4 grid gap-4" onSubmit={submitDialog} noValidate>
          {dialog && (
            <p>
              {dialog.kind === "delete"
                ? "Only events without booking history can be deleted."
                : `${dialog.event.name} has ${query.data?.events.find(({ id }) => id === dialog.event.id)?.availableSeats ?? dialog.event.availableSeats} seats available.`}
            </p>
          )}
          {dialog?.kind === "seats" && (
            <TextField
              label="Seats to add"
              type="number"
              min={1}
              max={integerLimit}
              step={1}
              value={seats}
              disabled={save.isPending}
              onChange={(e) => setSeats(e.currentTarget.value)}
            />
          )}
          {save.error && (
            <Feedback tone="error">{errorMessage(save.error)}</Feedback>
          )}
          <div className="ec-dialog-actions">
            <Button
              variant="secondary"
              disabled={save.isPending}
              onClick={() => setDialog(undefined)}
            >
              Close
            </Button>
            <Button
              type="submit"
              disabled={dialog?.kind === "seats" && !validSeats}
              pending={save.isPending}
            >
              {dialog?.kind === "delete" ? "Delete event" : "Save seats"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
