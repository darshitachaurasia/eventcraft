import { Link, NavLink, Outlet } from "react-router";
import { Ticket } from "lucide-react";
import { Button } from "../ui/Button";
import { useSession } from "../../features/auth/session";

export function AppLayout() {
  const { session, end } = useSession();
  return (
    <div className="ec-app">
      <a className="ec-skip" href="#main">
        Skip to content
      </a>
      <header className="ec-container">
        <nav className="ec-nav" aria-label="Main">
          <Link className="ec-brand" to={session ? "/events" : "/"}>
            <span>
              <Ticket size={20} aria-hidden="true" />
            </span>
            EventCraft
          </Link>
          {session ? (
            <ul>
              <li>
                <NavLink to="/events">Events</NavLink>
              </li>
              <li>
                <NavLink to="/bookings">My bookings</NavLink>
              </li>
              {session.user.role === "ADMIN" && (
                <li>
                  <NavLink to="/admin">Manage events</NavLink>
                </li>
              )}
              <li>
                <Button variant="secondary" onClick={end}>
                  Sign out
                </Button>
              </li>
            </ul>
          ) : (
            <ul>
              <li>
                <NavLink to="/login">Sign in</NavLink>
              </li>
            </ul>
          )}
        </nav>
      </header>
      <main id="main" className="ec-container mt-6" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
