import { useState, useEffect } from "react";
import api from "../services/api";
import Layout from "../components/Layout";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, BookMarked, Play, Sparkles } from "lucide-react";
import toast from "react-hot-toast";
import { getThumbnailUrl } from "../utils/youtube";
import "./Favorites.css";

function getLevelClass(level = "") {
  const normalized = level.toLocaleLowerCase("pt-BR");
  if (
    normalized.includes("iniciante") ||
    normalized.includes("básico") ||
    normalized.includes("basico") ||
    normalized.includes("beginner")
  ) {
    return "is-beginner";
  }
  if (
    normalized.includes("intermediário") ||
    normalized.includes("intermediario") ||
    normalized.includes("intermediate")
  ) {
    return "is-intermediate";
  }
  if (
    normalized.includes("avançado") ||
    normalized.includes("avancado") ||
    normalized.includes("advanced")
  ) {
    return "is-advanced";
  }
  return "is-default";
}

export function Favorites() {
  const [favoriteVideos, setFavoriteVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    async function loadFavorites() {
      try {
        const response = await api.get("/users/profile");
        setFavoriteVideos(response.data.favorites || []);
      } catch (err) {
        toast.error(err.response?.data?.error || "Erro ao carregar favoritos");
      } finally {
        setLoading(false);
      }
    }
    loadFavorites();
  }, []);

  return (
    <Layout>
      <div className="favorites-page">
        <div className="favorites-topbar">
          <button
            type="button"
            className="favorites-back-btn"
            onClick={() => navigate("/home")}
          >
            <ArrowLeft size={18} />
            Voltar para a biblioteca
          </button>
        </div>

        <header className="favorites-header">
          <h1 className="favorites-title">
            <BookMarked color="var(--accent-gold)" />
            Meus Estudos
          </h1>
          <span className="favorites-count" aria-live="polite">
            {loading
              ? "Carregando..."
              : `${favoriteVideos.length} ${
                  favoriteVideos.length === 1 ? "vídeo" : "vídeos"
                }`}
          </span>
        </header>

        {loading ? (
          <div
            className="favorites-grid"
            aria-busy="true"
            aria-label="Carregando favoritos"
          >
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="favorites-skeleton-card"
                aria-hidden="true"
              >
                <div className="favorites-skeleton favorites-skeleton-thumb" />
                <div className="favorites-skeleton-meta">
                  <div className="favorites-skeleton favorites-skeleton-badge" />
                  <div className="favorites-skeleton favorites-skeleton-badge is-short" />
                </div>
                <div className="favorites-skeleton favorites-skeleton-title" />
                <div className="favorites-skeleton favorites-skeleton-title is-short" />
              </div>
            ))}
          </div>
        ) : favoriteVideos.length === 0 ? (
          <div className="favorites-empty">
            <p>Você ainda não favoritou nenhum vídeo.</p>
            <button
              type="button"
              className="favorites-explore-btn"
              onClick={() => navigate("/home")}
            >
              Explorar biblioteca
            </button>
          </div>
        ) : (
          <div className="favorites-grid">
            {favoriteVideos.map((video) => (
              <article key={video._id} className="favorites-card">
                <div className="favorites-thumb-wrap" aria-hidden="true">
                  <img
                    src={getThumbnailUrl(video.url)}
                    alt={video.title}
                    className="favorites-thumb"
                    loading="lazy"
                  />
                  <span className="favorites-play-overlay">
                    <span className="favorites-play-icon">
                      <Play size={22} fill="currentColor" />
                    </span>
                  </span>
                </div>

                {(video.category || video.level) && (
                  <div className="favorites-badges">
                    {video.category && (
                      <span className="favorites-badge favorites-badge-category">
                        {video.category}
                      </span>
                    )}
                    {video.level && (
                      <span
                        className={`favorites-badge favorites-badge-level ${getLevelClass(video.level)}`}
                      >
                        {video.level}
                      </span>
                    )}
                  </div>
                )}

                <h3 className="favorites-card-title">{video.title}</h3>

                <div className="favorites-card-footer">
                  <span className="favorites-card-cta">
                    <Sparkles size={15} aria-hidden="true" />
                    Pronto para revisar
                  </span>
                  <ArrowRight
                    size={16}
                    className="favorites-card-arrow"
                    aria-hidden="true"
                  />
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
