import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm";

export default function ChatMessage({ type, text }) {
  const isUser = type === "user";

  return (
    <div className={`chat-message ${isUser ? "is-user" : "is-bot"}`}>
      <span className="chat-message-author">
        {isUser ? "Você" : "Treinador IA"}
      </span>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>
        {text}
      </ReactMarkdown>
    </div>
  );
}