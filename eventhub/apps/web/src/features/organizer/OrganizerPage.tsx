import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import type { Event } from "@eventhub/contracts";
import { http } from "../../api/http";
import { organizerKeys } from "../../api/queryKeys";

export function OrganizerPage() {
  const { data, isPending, error } = useQuery({
    queryKey: organizerKeys.list(),
    queryFn: () => http<{ items: Event[] }>("/organizer/events"),
  });

  return (
    <main className="page">
      <h1>Кабінет організатора</h1>
      {isPending ? <p>Завантаження…</p> : null}
      {error ? <p role="alert">Не вдалося завантажити події</p> : null}
      {data ? (
        <ul className="event-list">
          {data.items.map((e) => (
            <li key={e.id}>
              <Link to={`/organizer/events/${e.id}`}>
                <strong>{e.title}</strong>
              </Link>{" "}
              — {e.venue.city}, {new Date(e.startsAt).toLocaleDateString("uk-UA")}
            </li>
          ))}
        </ul>
      ) : null}
    </main>
  );
}
