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
  artwork: { src: string; alt: string };
  onBook: () => void;
  pending?: boolean;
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
}: EventCardProps) {
  return (
    <article className="ec-event-card">
      <div className="ec-event-art">
        <img src={artwork.src} alt={artwork.alt} />
        <span>{category}</span>
      </div>
      <div className="ec-event-content">
        <div className="ec-event-heading">
          <h3>{name}</h3>
          <StatusBadge status={availableSeats > 0 ? "available" : "soldOut"} />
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
            disabled={availableSeats === 0}
            pending={pending}
            onClick={onBook}
          >
            {pending
              ? "Booking…"
              : availableSeats > 0
                ? "Book tickets"
                : "Sold out"}
          </Button>
        </div>
      </div>
    </article>
  );
}
