import { Ticket } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

type NavigationLink = {
  href: string;
  label: string;
  current?: "page" | "location";
};

export function Navigation({
  homeHref,
  links,
  routed = false,
  action,
}: {
  homeHref: string;
  links: NavigationLink[];
  routed?: boolean;
  action?: ReactNode;
}) {
  const brand = (
    <>
      <span>
        <Ticket size={20} aria-hidden="true" />
      </span>{" "}
      EventCraft
    </>
  );
  return (
    <nav className="ec-nav" aria-label="Main">
      {routed ? (
        <Link className="ec-brand" to={homeHref}>
          {brand}
        </Link>
      ) : (
        <a className="ec-brand" href={homeHref}>
          {brand}
        </a>
      )}
      <ul>
        {links.map(({ href, label, current }) => (
          <li key={href}>
            {routed ? (
              <Link to={href} aria-current={current}>
                {label}
              </Link>
            ) : (
              <a href={href} aria-current={current}>
                {label}
              </a>
            )}
          </li>
        ))}
        {action && <li>{action}</li>}
      </ul>
    </nav>
  );
}
