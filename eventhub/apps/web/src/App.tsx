import { Routes, Route } from "react-router-dom";
import { CatalogPage } from "./features/catalog/CatalogPage";
import { EventDetailPage } from "./features/event/EventDetailPage";

export function App() {
  return (
    <Routes>
      <Route path="/" element={<CatalogPage />} />
      <Route path="/events/:eventId" element={<EventDetailPage />} />
    </Routes>
  );
}
