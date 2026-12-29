import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ApiError } from "../../api/http";
import { useAuth } from "./useAuth";

// Тип помилки приходить в адресі, текст для людини — тут
const OAUTH_ERRORS: Record<string, string> = {
  "oauth-state-mismatch": "Сеанс входу недійсний або перерваний. Спробуйте ще раз.",
  "oauth-not-configured": "Вхід через Google не налаштовано.",
  "oauth-email-not-verified": "Google не підтвердив пошту цього акаунта.",
  "account-exists-with-password":
    "Ця пошта вже зареєстрована з паролем. Увійдіть за допомогою пароля.",
  "oauth-failed": "Не вдалося увійти через Google.",
};

export function LoginPage() {
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const oauthCode = params.get("oauthError");
  const oauthMessage = oauthCode ? (OAUTH_ERRORS[oauthCode] ?? OAUTH_ERRORS["oauth-failed"]) : null;
  const from = (location.state as { from?: string } | null)?.from ?? "/me";

  if (status === "authenticated") return <Navigate to={from} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не вдалося увійти");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="page">
      <h1>Вхід</h1>

      {oauthMessage ? <p role="alert">{oauthMessage}</p> : null}
      {error ? <p role="alert">{error}</p> : null}

      <form onSubmit={(e) => void onSubmit(e)}>
        <p>
          <label>
            Пошта{" "}
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
        </p>
        <p>
          <label>
            Пароль{" "}
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
        </p>
        <button type="submit" disabled={pending}>
          Увійти
        </button>
      </form>

      <p>
        {/* Звичайне посилання, а не fetch: це перехід браузера на сторінку згоди Google */}
        <a href="/api/auth/google">Увійти через Google</a>
      </p>
    </main>
  );
}
