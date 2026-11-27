"use client";

import { useEffect, useRef, useState } from "react";

function placeOf(profile) {
  return [profile.college, profile.city].filter(Boolean).join(" · ");
}

export default function SwipeDeck({ profiles, onSwipe, paused, onOpen, onUndo, canUndo }) {
  const current = profiles[0];
  const hasMore = profiles.length > 1;
  const [motion, setMotion] = useState({ id: null, x: 0, mode: "idle" });
  const motionRef = useRef(motion);
  const origin = useRef({ x: 0, t: 0 });
  const timer = useRef(null);
  const busy = useRef(false);
  const onSwipeRef = useRef(onSwipe);
  const launchRef = useRef(() => {});

  onSwipeRef.current = onSwipe;

  function commit(next) {
    motionRef.current = next;
    setMotion(next);
  }

  function launch(direction) {
    const profile = profiles[0];
    if (!profile || paused || busy.current) return;
    if (motionRef.current.mode === "fly" && motionRef.current.id === profile.id) return;
    busy.current = true;
    const x = direction === "like" ? 680 : -680;
    commit({ id: profile.id, x, mode: "fly" });
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const ok = await onSwipeRef.current(profile, direction);
      busy.current = false;
      if (!ok) commit({ id: profile.id, x: 0, mode: "idle" });
    }, 280);
  }

  launchRef.current = launch;

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (paused) return undefined;
    function onKey(event) {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const tag = event.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON") return;
      event.preventDefault();
      launchRef.current(event.key === "ArrowRight" ? "like" : "pass");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [paused]);

  if (!current) return null;

  const active =
    motion.id === current.id ? motion : { id: current.id, x: 0, mode: "idle" };
  const likeOpacity = Math.max(0, Math.min(1, active.x / 110));
  const passOpacity = Math.max(0, Math.min(1, -active.x / 110));

  function onPointerDown(event) {
    if (paused || busy.current || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    origin.current = { x: event.clientX, t: Date.now() };
    commit({ id: current.id, x: 0, mode: "drag" });
  }

  function onPointerMove(event) {
    if (motionRef.current.mode !== "drag" || motionRef.current.id !== current.id) return;
    commit({
      id: current.id,
      x: event.clientX - origin.current.x,
      mode: "drag",
    });
  }

  function finishDrag(clientX) {
    if (motionRef.current.mode !== "drag" || motionRef.current.id !== current.id) return;
    const x = clientX - origin.current.x;
    const dt = Math.max(1, Date.now() - origin.current.t);
    const velocity = x / dt;
    if (x > 110 || (x > 46 && velocity > 0.55)) launch("like");
    else if (x < -110 || (x < -46 && velocity < -0.55)) launch("pass");
    else commit({ id: current.id, x: 0, mode: "idle" });
  }

  return (
    <div className="deck">
      <div className="stack">
        {hasMore ? <div className="card back" aria-hidden="true" /> : null}
        <article
          key={current.id}
          className={`card ${active.mode === "drag" ? "is-dragging" : ""}`}
          aria-label={`${current.name}, ${current.age}`}
          style={{
            transform: `translate3d(${active.x}px, 0, 0) rotate(${active.x / 22}deg)`,
            transition:
              active.mode === "drag"
                ? "none"
                : "transform .28s cubic-bezier(.18,.9,.22,1)",
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(event) => finishDrag(event.clientX)}
          onPointerCancel={(event) => finishDrag(event.clientX)}
        >
          <ProfileFace profile={current} />
          <span className="stamp like" style={{ opacity: likeOpacity }} aria-hidden="true">
            Like
          </span>
          <span className="stamp nope" style={{ opacity: passOpacity }} aria-hidden="true">
            Nope
          </span>
          <button
            type="button"
            className="info-btn"
            aria-label={`More about ${current.name}`}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => onOpen?.(current)}
          >
            i
          </button>
          <div className="card-shade" />
          <div className="card-copy">
            <h2>
              {current.name}
              <span>{current.age}</span>
            </h2>
            <p className="place">
              {current.gender === "man" ? "Man" : "Woman"} · {placeOf(current)}
            </p>
            <p className="bio">{current.bio}</p>
            <ul className="chips">
              {current.interests.map((interest) => (
                <li
                  key={interest}
                  className={(current.sharedInterests ?? []).includes(interest) ? "is-shared" : ""}
                >
                  {interest}
                </li>
              ))}
            </ul>
          </div>
        </article>
      </div>
      <div className="actions">
        <button
          type="button"
          className="round pass"
          aria-label={`Pass on ${current.name}`}
          onClick={() => launch("pass")}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M6 6l12 12M18 6 6 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        </button>
        <button
          type="button"
          className="round undo"
          aria-label="Undo last swipe"
          disabled={!canUndo}
          onClick={onUndo}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M8 8H4v4M4.5 9a8 8 0 1 1-1.2 4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        </button>
        <button
          type="button"
          className="round like"
          aria-label={`Like ${current.name}`}
          onClick={() => launch("like")}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 20s-7-4.5-9.1-8.7C1.3 8 3.4 4.8 6.8 4.8c2 0 3.3 1.1 5.2 3C13.9 5.9 15.2 4.8 17.2 4.8c3.4 0 5.5 3.2 3.9 6.5C19 15.5 12 20 12 20z"
              fill="currentColor"
            />
          </svg>
        </button>
      </div>
      <p className="hint">Drag left to pass, right to like. The buttons do the same.</p>
    </div>
  );
}

function ProfileFace({ profile }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [profile.id]);
  const letter = profile.name.trim().charAt(0);

  return (
    <div className="face" data-letter={letter}>
      {failed ? <span className="letter">{letter}</span> : null}
      {failed ? null : (
        <img
          src={profile.photo}
          alt=""
          draggable="false"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}
