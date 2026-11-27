"use client";

import { useEffect, useRef, useState } from "react";

export default function ChatThread({ profile, onBack, onChanged }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const sending = useRef(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/messages?profileId=${encodeURIComponent(profile.id)}`, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Couldn't open the chat.");
        if (!cancelled) setMessages(data.messages ?? []);
      })
      .catch((reason) => {
        if (!cancelled) setError(reason.message);
      });
    return () => {
      cancelled = true;
    };
  }, [profile.id]);

  async function send(event) {
    event.preventDefault();
    const body = text.trim();
    if (!body || sending.current) return;
    sending.current = true;
    setError("");
    const response = await fetch("/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileId: profile.id, body }),
    });
    const data = await response.json().catch(() => ({}));
    sending.current = false;
    if (!response.ok) {
      setError(data.error || "Couldn't send that.");
      return;
    }
    setMessages((current) => [...current, ...(data.messages ?? [])]);
    setText("");
    onChanged?.();
  }

  async function unmatch() {
    if (!window.confirm(`Unmatch ${profile.name}? The chat will close.`)) return;
    const response = await fetch("/unmatch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileId: profile.id }),
    });
    if (!response.ok) {
      setError("Couldn't unmatch.");
      return;
    }
    onChanged?.();
    onBack();
  }

  return (
    <section className="chat" aria-labelledby="chat-title">
      <header className="topbar">
        <button type="button" className="text-btn" onClick={onBack}>
          Back
        </button>
        <h1 id="chat-title">{profile.name}</h1>
        <button type="button" className="text-btn" onClick={unmatch}>
          Unmatch
        </button>
      </header>
      <ol className="thread">
        {messages.length === 0 ? <li className="thread-empty">Say hi. Only the two of you can see this.</li> : null}
        {messages.map((message) => (
          <li key={message.id} className={message.from === "me" ? "mine" : "theirs"}>
            {message.body}
          </li>
        ))}
      </ol>
      {error ? (
        <p className="banner" role="alert">
          {error}
        </p>
      ) : null}
      <form className="composer" onSubmit={send}>
        <input
          value={text}
          maxLength={500}
          placeholder="Message"
          aria-label={`Message ${profile.name}`}
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit" className="primary slim">
          Send
        </button>
      </form>
    </section>
  );
}
