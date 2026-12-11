import { useQueryClient } from "@tanstack/react-query";
import { useProtectedApi, useSession } from "../features/auth/session";

export function useSessionData() {
  const { session } = useSession();
  const client = useQueryClient();
  const request = useProtectedApi();
  const key = ["session", session?.scope] as const;
  return {
    key,
    request,
    refresh: () => client.invalidateQueries({ queryKey: key }),
  };
}
