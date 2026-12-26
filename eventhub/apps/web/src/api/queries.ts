import type { paths } from "@eventhub/contracts";
import { apiClient } from "./client";
import type { CatalogFilters } from "./queryKeys";

export const PAGE_SIZE = 6;

type EventsResponse = paths["/events"]["get"]["responses"][200]["content"]["application/json"];

type EventDetailResponse =
  paths["/events/{eventId}"]["get"]["responses"][200]["content"]["application/json"];

export async function fetchEvents(
  filters: CatalogFilters,
  cursor?: string | undefined,
): Promise<EventsResponse> {
  const { data, error } = await apiClient.GET("/events", {
    params: {
      query: {
        ...(filters.city ? { city: filters.city } : {}),
        ...(filters.from ? { from: filters.from } : {}),
        ...(cursor ? { cursor } : {}),
        limit: PAGE_SIZE,
      },
    },
  });

  if (error) throw error; // обязательно: иначе isError в TanStack Query не сработает
  return data;
}

export async function fetchEvent(eventId: string): Promise<EventDetailResponse> {
  const { data, error } = await apiClient.GET("/events/{eventId}", {
    params: {
      path: { eventId },
    },
  });

  if (error) throw error;
  return data;
}
