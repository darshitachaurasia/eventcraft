import { useQuery } from "@tanstack/react-query";
import { useSessionData } from "../../services/session-data";

export interface EventRecord {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: string;
  availableSeats: number;
}
export type EventDetails = Omit<EventRecord, "id" | "availableSeats">;
export const filterFields = [
  ["name", "Name", "search"],
  ["venue", "Venue", "text"],
  ["category", "Category", "text"],
  ["startDate", "Start date (UTC)", "date"],
  ["endDate", "End date (UTC)", "date"],
  ["minPrice", "Minimum price (₹)", "text"],
  ["maxPrice", "Maximum price (₹)", "text"],
] as const;
export type EventFilters = Partial<
  Record<(typeof filterFields)[number][0], string>
>;

export function useEvents(filters: EventFilters = {}) {
  const { request, key } = useSessionData();
  const params = new URLSearchParams();
  for (const [field] of filterFields) {
    const value = filters[field]?.trim();
    if (value) params.set(field, value);
  }
  const search = params.toString();
  return useQuery({
    queryKey: [...key, "events", search],
    queryFn: ({ signal }) =>
      request<{ events: EventRecord[] }>(
        search ? `/api/events/search?${search}` : "/api/events",
        { signal },
      ),
  });
}
