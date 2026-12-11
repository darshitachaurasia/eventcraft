import { Link } from "react-router";

export function HomePage() {
  return (
    <section className="ec-hero">
      <h1>EventCraft</h1>
      <p>Find upcoming events and keep your tickets in one place.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link className="ec-button" to="/events">
          Browse events
        </Link>
        <Link className="ec-button ec-button--secondary" to="/register">
          Create an account
        </Link>
      </div>
    </section>
  );
}
