import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { fetchEvents } from "../../api/queries";
import { eventKeys } from "../../api/queryKeys";
import { useCatalogFilters } from "./useCatalogFilters";

function getProblemTitle(error: unknown): string {
  if (typeof error === "object" && error !== null && "title" in error) {
    const title = (error as { title?: unknown }).title;
    if (typeof title === "string" && title.trim()) {
      return title;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "Не вдалося завантажити події";
}

export function EventList() {
  const { filters, reset, isEmpty } = useCatalogFilters();

  const {
    data,
    isPending,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: eventKeys.list(filters),
    queryFn: ({ pageParam }) => fetchEvents(filters, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  // 1. Загрузка (скелетон)
  if (isPending) {
    return (
      <ul className="event-list event-list--skeleton" aria-busy="true">
        {Array.from({ length: 6 }).map((_, i) => (
          <li key={i} className="event-card event-card--skeleton">
            Завантаження…
          </li>
        ))}
      </ul>
    );
  }

  // 2. Ошибка (title из problem+json + повтор)
  if (isError) {
    return (
      <div role="alert" className="catalog-error">
        <p>{getProblemTitle(error)}</p>
        <button type="button" onClick={() => void refetch()}>
          Спробувати ще раз
        </button>
      </div>
    );
  }

  const events = data.pages.flatMap((page) => page.items ?? []);

  // 3. Пустое состояние (кнопка сброса только при активных фильтрах)
  if (events.length === 0) {
    return (
      <div className="catalog-empty">
        <p>Подій за вибраними умовами не знайдено.</p>
        {!isEmpty && (
          <button type="button" onClick={reset}>
            Скинути фільтри
          </button>
        )}
      </div>
    );
  }

  // 4. Данные + пагинация
  return (
    <div className="catalog-content">
      <ul className="event-list">
        {events.map((e) => (
          <li key={e.id}>
            <Link to={`/events/${e.id}`}>
              <strong>{e.title}</strong>
            </Link>{" "}
            — {e.venue.city}, {new Date(e.startsAt).toLocaleString("uk-UA")}
            {" · від "}
            {(e.minPrice.amount / 100).toFixed(2)} грн
            {" · місць: "}
            {e.availableSeats}
          </li>
        ))}
      </ul>

      {hasNextPage && (
        <button type="button" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
          {isFetchingNextPage ? "Завантаження…" : "Показати ще"}
        </button>
      )}
    </div>
  );
}
