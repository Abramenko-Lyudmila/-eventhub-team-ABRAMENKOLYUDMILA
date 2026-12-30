import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import type { Event } from "@eventhub/contracts";
import { ApiError, http } from "../../api/http";
import { eventKeys, organizerKeys } from "../../api/queryKeys";

export function OrganizerEventPage() {
  const { eventId = "" } = useParams();
  const qc = useQueryClient();

  // Окремого ендпоїнта «одна подія кабінету» немає: беремо її зі списку власних подій.
  // Чужої події тут просто не буде — рівень 3 діє на сервері.
  const { data, isPending } = useQuery({
    queryKey: organizerKeys.list(),
    queryFn: () => http<{ items: Event[] }>("/organizer/events"),
  });
  const event = data?.items.find((e) => e.id === eventId);

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (event) setTitle(event.title);
  }, [event]);

  const save = useMutation({
    mutationFn: (nextTitle: string) =>
      http<Event>(`/organizer/events/${eventId}`, {
        method: "PATCH",
        body: JSON.stringify({ title: nextTitle }),
      }),
    onSuccess: () => {
      setMessage("Збережено");
      // інвалідація за префіксом: каталог і кабінет оновляться без перезавантаження
      void qc.invalidateQueries({ queryKey: eventKeys.all });
      void qc.invalidateQueries({ queryKey: organizerKeys.all });
    },
    onError: (err) => {
      setMessage(err instanceof ApiError ? err.message : "Не вдалося зберегти");
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    save.mutate(title);
  }

  if (isPending) return <p>Завантаження…</p>;
  if (!event) {
    return (
      <main className="page">
        <p role="alert">Подію не знайдено</p>
        <Link to="/organizer">До кабінету</Link>
      </main>
    );
  }

  return (
    <main className="page">
      <h1>Редагування події</h1>
      <form onSubmit={onSubmit}>
        <p>
          <label>
            Назва{" "}
            <input value={title} required maxLength={200} onChange={(e) => setTitle(e.target.value)} />
          </label>
        </p>
        <button type="submit" disabled={save.isPending}>
          Зберегти
        </button>
      </form>
      {message ? <p role="status">{message}</p> : null}
      <p>
        <Link to="/organizer">До кабінету</Link>
      </p>
    </main>
  );
}
