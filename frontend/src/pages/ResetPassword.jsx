import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import api from "../services/api";
import "./Login.css";

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const isPasswordStrong = password.length >= 6;
  const doPasswordsMatch =
    password === confirmPassword && confirmPassword !== "";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!isPasswordStrong) return setError("Senha muito curta.");
    if (!doPasswordsMatch) return setError("As senhas não coincidem.");

    setLoading(true);

    try {
      await api.post(`/auth/reset-password/${token}`, { password });
      toast.success("Senha alterada com sucesso! Faça login agora.");
      navigate("/login", { replace: true });
    } catch (error) {
      const mensagem =
        error.response?.data?.error ||
        error.response?.data?.message ||
        "Link expirado ou inválido.";
      setError(mensagem);
      toast.error(mensagem);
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
                Segurança da sua conta
              </span>
            </div>
          </div>

          <header className="auth-card-header">
            <h2>Redefinir senha</h2>
            <p>Escolha uma nova senha com pelo menos 6 caracteres.</p>
          </header>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="auth-field">
              <label htmlFor="new-password">Nova senha</label>
              <div className="auth-password-wrap">
                <input
                  id="new-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Mínimo de 6 caracteres"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError("");
                  }}
                  className={
                    password
                      ? isPasswordStrong
                        ? "is-valid"
                        : "is-invalid"
                      : ""
                  }
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
                </button>
              </div>
              {password && (
                <span
                  className={`auth-field-hint ${
                    isPasswordStrong ? "is-valid" : "is-invalid"
                  }`}
                >
                  {isPasswordStrong
                    ? "Senha válida"
                    : "Mínimo de 6 caracteres"}
                </span>
              )}
            </div>

            <div className="auth-field">
              <label htmlFor="confirm-password">Confirmar nova senha</label>
              <input
                id="confirm-password"
                type={showPassword ? "text" : "password"}
                placeholder="Repita a nova senha"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (error) setError("");
                }}
                className={
                  confirmPassword
                    ? doPasswordsMatch
                      ? "is-valid"
                      : "is-invalid"
                    : ""
                }
                autoComplete="new-password"
                required
              />
              {confirmPassword && !doPasswordsMatch && (
                <span className="auth-field-hint is-invalid">
                  As senhas não coincidem
                </span>
              )}
            </div>

            <button
              type="submit"
              className="auth-submit"
              disabled={!isPasswordStrong || !doPasswordsMatch || loading}
            >
              {loading ? (
                <>
                  <Loader2 size={18} className="auth-spinner" />
                  Atualizando...
                </>
              ) : (
                "Atualizar senha"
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
              <span>Sua senha é armazenada de forma criptografada.</span>
            </div>
          </footer>
        </div>
      </main>
    </div>
  );
}
