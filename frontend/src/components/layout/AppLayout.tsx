import { Outlet, useLocation } from "react-router";
import { Button } from "../ui/Button";
import { useSession } from "../../features/auth/session";
import { Navigation } from "./Navigation";

export function AppLayout() {
  const { session, end } = useSession();
  const { pathname } = useLocation();
  const links = session
    ? [
        { href: "/events", label: "Events" },
        { href: "/bookings", label: "My bookings" },
      ]
    : [{ href: "/login", label: "Sign in" }];
  if (session?.user.role === "ADMIN")
    links.push({ href: "/admin", label: "Manage events" });
  return (
    <div className="ec-app">
      <a className="ec-skip" href="#main">
        Skip to content
      </a>
      <header className="ec-container">
        <Navigation
          routed
          homeHref={session ? "/events" : "/"}
          links={links.map((link) => ({
            ...link,
            current: link.href === pathname ? "page" : undefined,
          }))}
          action={
            session && (
              <Button variant="secondary" onClick={end}>
                Sign out
              </Button>
            )
          }
        />
      </header>
      <main id="main" className="ec-container mt-6" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
