import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { Button } from "../../components/ui/Button";
import { Feedback } from "../../components/ui/Feedback";
import { TextField } from "../../components/ui/TextField";
import { api, errorMessage } from "../../services/api";
import { useSession, type LoginResult, type User } from "./session";

const destinations = ["/events", "/bookings", "/admin"];
function destination(value: unknown, role: User["role"]) {
  return typeof value === "string" &&
    destinations.includes(value) &&
    (value !== "/admin" || role === "ADMIN")
    ? value
    : "/events";
}

export function AuthPage({ register = false }: { register?: boolean }) {
  const { begin, session, expired } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const from: unknown = location.state?.from;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [validation, setValidation] = useState("");
  const [pending, setPending] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  if (session)
    return <Navigate to={destination(from, session.user.role)} replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (active.current) return;
    const normalized = email.trim().toLowerCase();
    if (
      !/^[!-~]+$/.test(normalized) ||
      !/^[^@]+@[^@]+\.[^@]+$/.test(normalized) ||
      normalized.length > 254
    ) {
      setValidation("Enter a valid email address.");
      return;
    }
    if (
      password.includes("\0") ||
      [...password].length < 12 ||
      new TextEncoder().encode(password).length > 72
    ) {
      setValidation("Use at least 12 characters and at most 72 UTF-8 bytes.");
      return;
    }
    setValidation("");
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    const options = {
      method: "POST" as const,
      body: { email: normalized, password },
      signal: controller.signal,
    };
    try {
      if (register) {
        await api<{ user: User }>("/api/auth/register", options);
        if (!controller.signal.aborted)
          navigate("/login", {
            replace: true,
            state: { from, registered: true },
          });
      } else {
        const result = await api<LoginResult>("/api/auth/login", options);
        if (!controller.signal.aborted) {
          begin(result);
          navigate(destination(from, result.user.role), { replace: true });
        }
      }
    } catch (error) {
      if (!controller.signal.aborted) setValidation(errorMessage(error));
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  const title = register ? "Create an account" : "Sign in";
  return (
    <section className="mx-auto grid max-w-lg gap-5 rounded-card border border-divider bg-surface p-6 sm:p-8">
      <h1>{title}</h1>
      {!register && expired && (
        <p role="status">
          Your session ended. Sign in again to continue. If you were confirming
          a booking, check My bookings before trying again.
        </p>
      )}
      {location.state?.registered && (
        <Feedback tone="success">
          Account created. Sign in to continue.
        </Feedback>
      )}
      <form onSubmit={submit} noValidate className="grid gap-4">
        <TextField
          label="Email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.currentTarget.value)}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete={register ? "new-password" : "current-password"}
          required
          value={password}
          onChange={(e) => setPassword(e.currentTarget.value)}
          hint={
            register
              ? "Use at least 12 characters and at most 72 UTF-8 bytes."
              : undefined
          }
        />
        {validation && <Feedback tone="error">{validation}</Feedback>}
        <Button type="submit" pending={pending}>
          {title}
        </Button>
      </form>
      <Link
        className="ec-link justify-self-start"
        to={register ? "/login" : "/register"}
        state={{ from }}
      >
        {register
          ? "Already registered? Sign in"
          : "New to EventCraft? Create an account"}
      </Link>
    </section>
  );
}
