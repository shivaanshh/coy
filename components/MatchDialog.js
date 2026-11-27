"use client";

function placeOf(profile) {
  return [profile.college, profile.city].filter(Boolean).join(" · ");
}

export default function MatchDialog({ match, onKeep, onMatches, onChat }) {
  const { profile } = match;

  return (
    <section className="match" role="dialog" aria-modal="true" aria-labelledby="match-title">
      <p className="mark">
        coy<span>.</span>
      </p>
      <div className="match-photo">
        <img src={profile.photo} alt="" />
      </div>
      <h2 id="match-title" tabIndex={-1}>
        It&apos;s a match!
      </h2>
      <p className="match-copy">
        You and {profile.name} both liked each other.
      </p>
      <p className="match-quiet">That&apos;s the only time either of you finds out.</p>
      <div className="match-actions">
        <button type="button" className="primary" onClick={onChat}>
          Say hi
        </button>
        <button type="button" className="ghost" onClick={onKeep}>
          Keep discovering
        </button>
        <button type="button" className="ghost" onClick={onMatches}>
          See matches
        </button>
      </div>
      <p className="sr-only">{placeOf(profile)}</p>
    </section>
  );
}
