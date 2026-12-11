import { useState } from "react";
import emptyArt from "../assets/illustrations/empty-bookings.svg";
import jazzArt from "../assets/illustrations/jazz.svg";
import { Navigation } from "../components/layout/Navigation";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { EmptyState, Feedback, StatusBadge } from "../components/ui/Feedback";
import { TextField } from "../components/ui/TextField";
import { EventCard } from "../features/events/EventCard";

export default function DesignPreview() {
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const matches = "evening jazz river hall concert".includes(
    search.trim().toLowerCase(),
  );

  return (
    <div className="ec-preview" id="top">
      <a className="ec-skip" href="#main">
        Skip to content
      </a>
      <header className="ec-container">
        <Navigation
          homeHref="#top"
          links={[
            { href: "#events", label: "Events" },
            { href: "#bookings", label: "My bookings" },
          ]}
        />
      </header>
      <main id="main" className="ec-container" tabIndex={-1}>
        <section className="ec-hero">
          <h1>Find your next event.</h1>
          <p>Discover live events and find a seat for something you’ll love.</p>
        </section>
        <div className="ec-preview-grid">
          <section
            id="events"
            aria-labelledby="events-heading"
            className="ec-events"
          >
            <div className="ec-section-title">
              <h2 id="events-heading">Upcoming events</h2>
              <span role="status">{matches ? "1 event" : "0 events"}</span>
            </div>
            <TextField
              label="Search events"
              type="search"
              placeholder="Try jazz or River Hall"
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
            />
            {matches ? (
              <EventCard
                name="Evening Jazz"
                category="Concert"
                startsAt="2027-03-15T18:30:00+05:30"
                dateLabel="15 March 2027 · 6:30 pm IST"
                venue="River Hall"
                priceLabel="₹500.00"
                availableSeats={12}
                artwork={{
                  src: jazzArt,
                  alt: "A saxophone with musical notes and vinyl grooves",
                }}
                onBook={() => setDialogOpen(true)}
              />
            ) : (
              <EmptyState title="No matching events">
                Try a different search term.
              </EmptyState>
            )}
            {confirmed && (
              <Feedback tone="success">
                Your ticket selection was confirmed in this preview.
              </Feedback>
            )}
          </section>
          <aside
            id="bookings"
            aria-labelledby="bookings-heading"
            className="ec-aside"
          >
            <h2 id="bookings-heading">My bookings</h2>
            <div className="ec-bookings-empty">
              <img src={emptyArt} alt="" />
              <h3>No bookings yet</h3>
              <p>Your tickets will appear here once you book an event.</p>
            </div>
            <section className="ec-states" aria-labelledby="states-heading">
              <h3 id="states-heading">Booking states</h3>
              <div className="ec-states-row">
                <StatusBadge status="confirmed" />
                <StatusBadge status="cancelled" />
              </div>
              <div className="ec-states-row">
                <Button variant="secondary" disabled>
                  Sold out
                </Button>
                <Button pending>Booking…</Button>
              </div>
            </section>
          </aside>
        </div>
      </main>
      <ConfirmDialog
        open={dialogOpen}
        title="Book Evening Jazz?"
        description="Preview your selection of one ticket at ₹500.00."
        confirmLabel="Confirm selection"
        onClose={() => setDialogOpen(false)}
        onConfirm={() => {
          setConfirmed(true);
          setDialogOpen(false);
        }}
      />
    </div>
  );
}
