import { useState } from "react";

export default function Chat({ messages, chatSync, consultationLinks, onSubmitMessage }) {
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const text = input.trim();
    if (!text || isSending) return;

    setIsSending(true);
    const success = await onSubmitMessage(text);
    setIsSending(false);

    if (success) {
      setInput("");
    }
  };

  return (
    <section className="view active" aria-label="AI 상담">
      <section className="chat-panel">
        <div className="section-heading">
          <p className="eyebrow">AI 상담</p>
          <h2>통합 상담</h2>
        </div>
        <p className="chat-description">
          근로조건, 급여, 근무기록, 퇴사, 주휴수당처럼 지금 궁금한 내용을 바로 질문하세요.
        </p>
        <div className="chat-stream" aria-live="polite">
          {messages.length ? (
            messages.map((message, index) => (
              <div
                className={`message ${message.role === "user" ? "user" : "bot"}`}
                key={message.id || `${message.role}-${index}`}
              >
                <small>{message.role === "user" ? "나" : "알바권리 AI"}</small>
                {message.text}
              </div>
            ))
          ) : null}
        </div>
        <p className={`sync-note ${chatSync.status}`}>{chatSync.message}</p>
        {consultationLinks?.length ? (
          <section className="reference-panel" aria-label="공식 상담 안내">
            <strong>공식 상담 채널</strong>
            <ul className="reference-list">
              {consultationLinks.map((item) => (
                <li key={item.url}>
                  <a href={item.url} rel="noreferrer" target="_blank">
                    {item.label}
                  </a>
                  {item.phone ? <span>{item.phone}</span> : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <form className="chat-form" onSubmit={handleSubmit}>
          <input
            autoComplete="off"
            onChange={(event) => setInput(event.target.value)}
            placeholder="질문을 입력하세요"
            type="text"
            value={input}
          />
          <button className="primary-button" disabled={isSending} type="submit">
            {isSending ? "전송 중..." : "전송"}
          </button>
        </form>
      </section>
    </section>
  );
}
