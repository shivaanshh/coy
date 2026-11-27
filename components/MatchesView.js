"use client";

function placeOf(profile) {
  return [profile.college, profile.city].filter(Boolean).join(" · ");
}

export default function MatchesView({ matches, onBack, onReset, onOpen }) {
  return (
    <section className="matches" aria-labelledby="matches-title">
      <header className="topbar">
        <button type="button" className="text-btn" onClick={onBack}>
          Back
        </button>
        <h1 id="matches-title">Matches</h1>
        <span className="topbar-side" />
      </header>
      {matches.length === 0 ? (
        <div className="empty">
          <h2>No matches yet</h2>
          <p>
            A match appears only when you both like each other. A like on its own stays
            private.
          </p>
        </div>
      ) : (
        <ul className="match-list">
          {matches.map((match) => (
            <li key={match.profile.id}>
              <button type="button" className="match-open" onClick={() => onOpen(match.profile)}>
                <img src={match.profile.photo} alt="" />
                <div>
                  <strong>
                    {match.profile.name}, {match.profile.age}
                  </strong>
                  <span>{placeOf(match.profile)}</span>
                  <em>{match.lastMessage || "It's mutual. Say hi."}</em>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="text-btn reset" onClick={onReset}>
        Reset demo
      </button>
    </section>
  );
}
