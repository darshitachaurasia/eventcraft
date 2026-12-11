import type { ComponentPropsWithoutRef } from "react";
import { ArrowUpRight, LoaderCircle } from "lucide-react";

type ButtonProps = ComponentPropsWithoutRef<"button"> & {
  variant?: "primary" | "secondary";
  pending?: boolean;
  arrow?: boolean;
};

export function Button({
  variant = "primary",
  pending,
  arrow,
  disabled,
  children,
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      className={`ec-button ec-button--${variant} ${className}`}
    >
      {pending && (
        <LoaderCircle className="ec-spinner" size={17} aria-hidden="true" />
      )}
      {children}
      {arrow && (
        <span className="ec-action-icon">
          <ArrowUpRight size={16} aria-hidden="true" />
        </span>
      )}
    </button>
  );
}
