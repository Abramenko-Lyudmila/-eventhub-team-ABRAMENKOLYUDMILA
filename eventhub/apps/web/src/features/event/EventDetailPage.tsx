import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { fetchEvent } from "../../api/queries";
import { eventKeys } from "../../api/queryKeys";

export function EventDetailPage() {
  const { eventId } = useParams();

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: eventKeys.detail(eventId ?? ""),
    queryFn: () => fetchEvent(eventId!),
    enabled: Boolean(eventId),
  });

  if (!eventId) {
    return <p role="alert">Некоректний ідентифікатор події.</p>;
  }

  if (isPending) {
    return <p aria-busy="true">Завантаження події…</p>;
  }

  if (isError) {
    const message =
      typeof error === "object" && error !== null && "title" in error
        ? String((error as { title?: unknown }).title ?? "Помилка")
        : "Не вдалося завантажити подію";

    return (
      <div role="alert">
        <p>{message}</p>
        <button type="button" onClick={() => void refetch()}>
          Спробувати ще раз
        </button>
      </div>
    );
  }

  return (
    <main className="event-detail">
      <Link to="/">← Назад до каталогу</Link>
      <h1>{data.title}</h1>
      <p>
        {data.venue.city} · {new Date(data.startsAt).toLocaleString("uk-UA")}
      </p>
      <p>
        Від {(data.minPrice.amount / 100).toFixed(2)} грн · Вільних місць: {data.availableSeats}
      </p>
    </main>
  );
}
