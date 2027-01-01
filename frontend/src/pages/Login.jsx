import { createElement, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Bookmark,
  BookOpen,
  Eye,
  EyeOff,
  Loader2,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../services/api";
import "./Login.css";

const VALUE_PILLARS = [
  {
    icon: BookOpen,
    title: "Biblioteca estruturada por posição",
    description: "Organize estudos de passagem, guarda, raspagens e finalizações por nível.",
  },
  {
    icon: MessageSquareText,
    title: "Assistente de IA baseado nas aulas",
    description: "Tire dúvidas técnicas direto da transcrição real dos vídeos que você está assistindo.",
  },
  {
    icon: Bookmark,
    title: "Revisão rápida antes do treino",
    description: "Salve suas posições favoritas e volte exatamente no detalhe que importa.",
  },
];

export function Login() {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const isLogin = mode === "login";

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const endpoint = isLogin ? "/auth/login" : "/auth/register";
    const payload = isLogin ? { email, password } : { name, email, password };

    try {
      const response = await api.post(endpoint, payload);

      if (!isLogin) {
        toast.success("Conta criada com sucesso! Agora faça seu login.");
        setMode("login");
        setPassword("");
        return;
      }

      const { accessToken, refreshToken, user } = response.data;

      localStorage.setItem("token", accessToken);
      localStorage.setItem("refreshToken", refreshToken);
      localStorage.setItem("user", JSON.stringify(user));

      if (user?.name) localStorage.setItem("userName", user.name);
      const userName = user?.name ? user.name : "Guerreiro";

      toast.success(`Bem-vindo de volta, ${userName}`);
      navigate("/home");
    } catch (err) {
      const errorMessage =
        err.response?.data?.error ||
        err.response?.data?.message ||
        "E-mail ou senha inválidos.";
      toast.error(errorMessage);
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-bg-grid" aria-hidden="true" />

      <main className="auth-layout">
        <section className="auth-showcase" aria-label="Sobre o BJJ Learning">
          <div className="auth-brand">
            <img
              src="/bjj_learning_favicon.png"
              alt="Logo BJJ Learning"
              className="auth-brand-logo"
            />
            <div className="auth-brand-text">
              <span className="auth-brand-name">BJJ Learning</span>
              <span className="auth-brand-tagline">
                Seu copiloto de estudo no tatame
              </span>
            </div>
          </div>

          <div className="auth-hero">
            <span className="auth-eyebrow">
              <Sparkles size={14} />
              Estudo técnico com IA
            </span>
            <h1>
              Pare de se perder em horas de vídeo.{" "}
              <span>Estude cada posição com IA.</span>
            </h1>
            <p className="auth-hero-desc">
              Transforme aulas avulsas em um sistema de estudo claro. Pesquise
              conceitos, revise detalhes mecânicos e entre no tatame sabendo
              exatamente o que testar.
            </p>
          </div>

          <ul className="auth-pillars">
            {VALUE_PILLARS.map(({ icon, title, description }) => (
              <li key={title} className="auth-pillar">
                <div className="auth-pillar-icon" aria-hidden="true">
                  {createElement(icon, { size: 18 })}
                </div>
                <div>
                  <strong>{title}</strong>
                  <p>{description}</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="auth-preview" aria-hidden="true">
            <div className="auth-preview-header">
              <span className="auth-preview-dot" />
              <span className="auth-preview-dot" />
              <span className="auth-preview-dot" />
              <span className="auth-preview-label">
                Aula ativa • Passagem Toreando
              </span>
            </div>
            <div className="auth-preview-body">
              <div className="auth-preview-msg auth-preview-user">
                Qual o principal erro ao controlar a calça na entrada?
              </div>
              <div className="auth-preview-msg auth-preview-ai">
                Manter os braços esticados cedo demais. Mantenha os cotovelos
                próximos e redirecione os joelhos antes de acelerar o passo...
              </div>
            </div>
            <div className="auth-belt-bar">
              <span className="belt-segment belt-beginner" />
              <span className="belt-segment belt-intermediate" />
              <span className="belt-segment belt-advanced" />
            </div>
          </div>
        </section>

        <section className="auth-panel">
          <div className="auth-card">
            <div
              className="auth-tabs"
              role="tablist"
              aria-label="Modo de autenticação"
            >
              <button
                type="button"
                role="tab"
                aria-selected={isLogin}
                className={`auth-tab ${isLogin ? "is-active" : ""}`}
                onClick={() => switchMode("login")}
              >
                Entrar
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!isLogin}
                className={`auth-tab ${!isLogin ? "is-active" : ""}`}
                onClick={() => switchMode("signup")}
              >
                Criar conta
              </button>
            </div>

            <header className="auth-card-header">
              <h2>
                {isLogin ? "Entrar na sua conta" : "Crie sua conta gratuita"}
              </h2>
              <p>
                {isLogin
                  ? "Acesse suas aulas salvas e continue de onde parou."
                  : "Comece a organizar seus estudos de Jiu-Jitsu em segundos."}
              </p>
            </header>

            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}

            <form onSubmit={handleSubmit} className="auth-form">
              {!isLogin && (
                <div className="auth-field">
                  <label htmlFor="auth-name">Nome completo</label>
                  <input
                    id="auth-name"
                    type="text"
                    placeholder="Ex.: Lucas Silva"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    required
                  />
                </div>
              )}

              <div className="auth-field">
                <label htmlFor="auth-email">E-mail</label>
                <input
                  id="auth-email"
                  type="email"
                  placeholder="voce@exemplo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>

              <div className="auth-field">
                <div className="auth-label-row">
                  <label htmlFor="auth-password">Senha</label>
                  {isLogin && (
                    <Link to="/forgot-password" className="auth-forgot-link">
                      Esqueceu a senha?
                    </Link>
                  )}
                </div>
                <div className="auth-password-wrap">
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Digite sua senha"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={isLogin ? "current-password" : "new-password"}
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
              </div>

              <button
                type="submit"
                className="auth-submit"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader2 size={18} className="auth-spinner" />
                    {isLogin ? "Entrando..." : "Criando conta..."}
                  </>
                ) : isLogin ? (
                  "Entrar"
                ) : (
                  "Criar conta"
                )}
              </button>
            </form>

            <footer className="auth-card-footer">
              <p className="auth-switch-hint">
                {isLogin ? "Não possui conta?" : "Já possui uma conta?"}{" "}
                <button
                  type="button"
                  className="auth-inline-link"
                  onClick={() => switchMode(isLogin ? "signup" : "login")}
                >
                  {isLogin ? "Criar conta" : "Fazer login"}
                </button>
              </p>

              <div className="auth-trust">
                <ShieldCheck size={14} />
                <span>Feito para praticantes que levam o estudo a sério.</span>
              </div>
            </footer>
          </div>
        </section>
      </main>
    </div>
  );
}
