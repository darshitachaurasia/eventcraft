import { Ticket } from "lucide-react";

type NavigationLink = {
  href: string;
  label: string;
  current?: "page" | "location";
};

export function Navigation({
  homeHref,
  links,
}: {
  homeHref: string;
  links: NavigationLink[];
}) {
  return (
    <nav className="ec-nav" aria-label="Main">
      <a className="ec-brand" href={homeHref}>
        <span>
          <Ticket size={20} aria-hidden="true" />
        </span>{" "}
        EventCraft
      </a>
      <ul>
        {links.map(({ href, label, current }) => (
          <li key={href}>
            <a href={href} aria-current={current}>
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
