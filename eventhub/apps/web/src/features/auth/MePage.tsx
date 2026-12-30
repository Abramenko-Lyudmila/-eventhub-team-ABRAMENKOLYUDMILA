import { useNavigate } from "react-router-dom";
import { useAuth } from "./useAuth";

export function MePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) return null;

  return (
    <main className="page">
      <h1>Профіль</h1>
      <p>
        Пошта: <strong>{user.email}</strong>
      </p>
      <p>
        Роль: <strong>{user.role}</strong>
      </p>
      <button
        type="button"
        onClick={() => {
          void logout().then(() => navigate("/login", { replace: true }));
        }}
      >
        Вийти
      </button>
    </main>
  );
}
