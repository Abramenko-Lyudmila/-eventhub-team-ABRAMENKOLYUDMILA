import { EventList } from "./EventList";
import { useCatalogFilters } from "./useCatalogFilters";

export function CatalogPage() {
  const { filters, setFilter, reset, isEmpty } = useCatalogFilters();

  return (
    <main className="catalog-page">
      <header>
        <h1>EventHub</h1>
        <p>Квитки на події</p>
      </header>

      <section className="catalog-filters">
        <input
          type="text"
          placeholder="Місто (наприклад, Львів)"
          value={filters.city ?? ""}
          onChange={(e) => setFilter("city", e.target.value || undefined)}
        />
        <input
          type="date"
          value={filters.from ?? ""}
          onChange={(e) => setFilter("from", e.target.value || undefined)}
        />
        {!isEmpty && (
          <button type="button" onClick={reset}>
            Скинути фільтри
          </button>
        )}
      </section>

      <h2>Каталог подій</h2>
      <EventList />
    </main>
  );
}
