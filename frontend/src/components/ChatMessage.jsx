export default function ChatMessage({ type, text }) {
  const isUser = type === "user";

  return (
    <div className={`chat-message ${isUser ? "is-user" : "is-bot"}`}>
      <span className="chat-message-author">
        {isUser ? "Você" : "Treinador IA"}
      </span>
      <p className="chat-message-text">{text}</p>
    </div>
  );
}