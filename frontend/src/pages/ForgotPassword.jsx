import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Loader2, ShieldCheck } from "lucide-react";
import api from "../services/api";
import "./Login.css";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");

    try {
      await api.post("/auth/forgot-password", { email });
      setMessage(
        "Se o e-mail estiver cadastrado, você receberá um link de recuperação.",
      );
    } catch (error) {
      setError(
        error.response?.data?.error ||
          "Erro ao processar solicitação. Tente novamente.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-bg-grid" aria-hidden="true" />

      <main className="auth-panel">
        <div className="auth-card">
          <div className="auth-brand">
            <img
              src="/bjj_learning_favicon.png"
              alt="Logo BJJ Learning"
              className="auth-brand-logo"
            />
            <div className="auth-brand-text">
              <span className="auth-brand-name">BJJ Learning</span>
              <span className="auth-brand-tagline">
                Recuperação de acesso
              </span>
            </div>
          </div>

          <header className="auth-card-header">
            <h2>Recuperar senha</h2>
            <p>
              Informe o e-mail da sua conta para receber um link seguro de
              redefinição.
            </p>
          </header>

          <div aria-live="polite">
            {message && <p className="auth-success">{message}</p>}
            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="auth-field">
              <label htmlFor="forgot-email">E-mail</label>
              <input
                id="forgot-email"
                type="email"
                placeholder="voce@exemplo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <button type="submit" className="auth-submit" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 size={18} className="auth-spinner" />
                  Enviando link...
                </>
              ) : (
                "Enviar link de recuperação"
              )}
            </button>
          </form>

          <footer className="auth-card-footer">
            <p className="auth-switch-hint">
              <Link
                to="/login"
                className="auth-forgot-link"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.35rem",
                }}
              >
                <ArrowLeft size={15} />
                Voltar para o login
              </Link>
            </p>

            <div className="auth-trust">
              <ShieldCheck size={14} />
              <span>Link válido por tempo limitado para sua segurança.</span>
            </div>
          </footer>
        </div>
      </main>
    </div>
  );
}
