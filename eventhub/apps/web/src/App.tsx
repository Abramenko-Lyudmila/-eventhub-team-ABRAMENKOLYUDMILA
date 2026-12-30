import { Link, Route, Routes } from "react-router-dom";
import { CatalogPage } from "./features/catalog/CatalogPage";
import { EventDetailPage } from "./features/event/EventDetailPage";
import { LoginPage } from "./features/auth/LoginPage";
import { MePage } from "./features/auth/MePage";
import { RequireAuth } from "./features/auth/RequireAuth";
import { RequireRole } from "./features/auth/RequireRole";
import { useAuth } from "./features/auth/useAuth";
import { OrganizerPage } from "./features/organizer/OrganizerPage";
import { OrganizerEventPage } from "./features/organizer/OrganizerEventPage";

function Header() {
  const { user, status } = useAuth();
  const canOrganize = user?.role === "ORGANIZER" || user?.role === "ADMIN";

  return (
    <nav style={{ display: "flex", gap: "1rem", padding: "0.75rem 1rem", flexWrap: "wrap" }}>
      <Link to="/">Каталог</Link>
      {canOrganize ? <Link to="/organizer">Кабінет організатора</Link> : null}
      {status === "authenticated" ? (
        <Link to="/me">{user?.email}</Link>
      ) : status === "anonymous" ? (
        <Link to="/login">Увійти</Link>
      ) : null}
    </nav>
  );
}

export function App() {
  return (
    <>
      <Header />
      <Routes>
        <Route path="/" element={<CatalogPage />} />
        <Route path="/events/:eventId" element={<EventDetailPage />} />
        <Route path="/login" element={<LoginPage />} />

        <Route element={<RequireAuth />}>
          <Route path="/me" element={<MePage />} />
          <Route element={<RequireRole roles={["ORGANIZER", "ADMIN"]} />}>
            <Route path="/organizer" element={<OrganizerPage />} />
            <Route path="/organizer/events/:eventId" element={<OrganizerEventPage />} />
          </Route>
        </Route>
      </Routes>
    </>
  );
}
