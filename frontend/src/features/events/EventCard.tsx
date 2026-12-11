import { CalendarDays, MapPin } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { StatusBadge } from "../../components/ui/Feedback";

interface EventCardProps {
  name: string;
  category: string;
  startsAt: string;
  dateLabel: string;
  venue: string;
  priceLabel: string;
  availableSeats: number;
  artwork?: { src: string; alt: string };
  onBook: () => void;
  pending?: boolean;
  started?: boolean;
}

export function EventCard({
  name,
  category,
  startsAt,
  dateLabel,
  venue,
  priceLabel,
  availableSeats,
  artwork,
  onBook,
  pending,
  started = false,
}: EventCardProps) {
  return (
    <article className="ec-event-card">
      <div className="ec-event-art">
        {artwork ? (
          <img src={artwork.src} alt={artwork.alt} />
        ) : (
          <div className="h-24 bg-pastel-lime" aria-hidden="true" />
        )}
        <span>{category}</span>
      </div>
      <div className="ec-event-content">
        <div className="ec-event-heading">
          <h3>{name}</h3>
          <StatusBadge
            status={
              started ? "started" : availableSeats > 0 ? "available" : "soldOut"
            }
          />
        </div>
        <ul className="ec-event-meta">
          <li>
            <CalendarDays size={18} aria-hidden="true" />
            <time dateTime={startsAt}>{dateLabel}</time>
          </li>
          <li>
            <MapPin size={18} aria-hidden="true" />
            {venue}
          </li>
        </ul>
        <div className="ec-event-action">
          <div>
            <strong>{priceLabel}</strong>
            <span>
              {availableSeats} {availableSeats === 1 ? "seat" : "seats"} left
            </span>
          </div>
          <Button
            arrow
            disabled={started || availableSeats === 0}
            pending={pending}
            onClick={onBook}
          >
            {pending
              ? "Booking…"
              : started
                ? "Event started"
                : availableSeats > 0
                  ? "Book tickets"
                  : "Sold out"}
          </Button>
        </div>
      </div>
    </article>
  );
}
