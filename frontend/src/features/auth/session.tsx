import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { EventFilters } from "../events/events-api";
import { ApiError, api } from "../../services/api";

export interface User {
  id: string;
  email: string;
  role: "USER" | "ADMIN";
}
export interface LoginResult {
  user: User;
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
}
type Session = { user: User; token: string; expiresAt: number; scope: number };
type SessionValue = {
  session: Session | null;
  expired: boolean;
  eventFilters: EventFilters;
  setEventFilters: (filters: EventFilters) => void;
  begin: (result: LoginResult) => void;
  end: () => void;
  expire: (token: string) => void;
};
const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [expired, setExpired] = useState(false);
  const [eventFilters, setEventFilters] = useState<EventFilters>({});
  const active = useRef<string | null>(null);
  const generation = useRef(0);

  const end = useCallback(() => {
    active.current = null;
    client.clear();
    setSession(null);
    setExpired(false);
    setEventFilters({});
  }, [client]);

  const expire = useCallback(
    (token: string) => {
      if (token === active.current) {
        end();
        setExpired(true);
      }
    },
    [end],
  );

  function begin(result: LoginResult) {
    setExpired(false);
    setEventFilters({});
    client.clear();
    active.current = result.accessToken;
    setSession({
      user: result.user,
      token: result.accessToken,
      expiresAt: Date.now() + result.expiresIn * 1000,
      scope: ++generation.current,
    });
  }

  useEffect(() => {
    if (!session) return;
    const check = () => {
      if (Date.now() >= session.expiresAt) expire(session.token);
    };
    const timer = window.setTimeout(
      check,
      Math.max(0, session.expiresAt - Date.now()),
    );
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [session, expire]);

  return (
    <SessionContext
      value={{
        session,
        expired,
        eventFilters,
        setEventFilters,
        begin,
        end,
        expire,
      }}
    >
      {children}
    </SessionContext>
  );
}

export function useSession() {
  const value = use(SessionContext);
  if (!value) throw new Error("SessionProvider is required.");
  return value;
}

export function useProtectedApi() {
  const { session, expire } = useSession();
  return async function request<T>(
    path: Parameters<typeof api>[0],
    options?: Parameters<typeof api>[1],
  ): Promise<T> {
    if (!session || Date.now() >= session.expiresAt) {
      if (session) expire(session.token);
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
    }
    try {
      return await api<T>(path, { ...options, token: session.token });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401)
        expire(session.token);
      throw error;
    }
  };
}
