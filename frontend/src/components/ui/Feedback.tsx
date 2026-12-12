import { useId, type ReactNode } from "react";
import {
  CircleAlert,
  CircleCheck,
  CircleMinus,
  Ticket,
  TriangleAlert,
} from "lucide-react";

const statuses = {
  started: { label: "Started", Icon: CircleMinus, tone: "neutral" },
  available: { label: "Available", Icon: Ticket, tone: "success" },
  confirmed: { label: "Confirmed", Icon: CircleCheck, tone: "success" },
  cancelled: { label: "Cancelled", Icon: CircleMinus, tone: "neutral" },
  soldOut: { label: "Sold out", Icon: CircleMinus, tone: "warning" },
} as const;

export function StatusBadge({ status }: { status: keyof typeof statuses }) {
  const { label, Icon, tone } = statuses[status];
  return (
    <span className={`ec-status ec-status--${tone}`}>
      <Icon size={15} aria-hidden="true" />
      {label}
    </span>
  );
}

export function Feedback({
  tone,
  children,
}: {
  tone: "success" | "error";
  children: ReactNode;
}) {
  const Icon = tone === "error" ? TriangleAlert : CircleCheck;
  return (
    <div
      className={`ec-feedback ec-status--${tone}`}
      role={tone === "error" ? "alert" : "status"}
    >
      <Icon size={19} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  const id = useId();
  return (
    <section className="ec-empty" aria-labelledby={id}>
      <CircleAlert size={22} aria-hidden="true" />
      <h3 id={id}>{title}</h3>
      <p role="status">{children}</p>
      {action}
    </section>
  );
}
