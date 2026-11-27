"use client";

import { useState } from "react";

const REASONS = [
  ["fake", "Fake profile"],
  ["harassment", "Harassment"],
  ["spam", "Spam"],
  ["underage", "Under 18"],
];

function placeOf(profile) {
  return [profile.college, profile.city].filter(Boolean).join(" · ");
}

export default function ProfileSheet({ profile, onClose, onBlock, onReport }) {
  const [reporting, setReporting] = useState(false);
  const shared = new Set(profile.sharedInterests ?? []);

  return (
    <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="profile-title">
      <header className="topbar">
        <button type="button" className="text-btn" onClick={onClose}>
          Close
        </button>
        <h2 id="profile-title">Profile</h2>
        <span className="topbar-side" />
      </header>
      <div className="sheet-body">
        <img className="sheet-photo" src={profile.photo} alt="" />
        <h3>
          {profile.name}, {profile.age}
        </h3>
        <p className="place dark">
          {profile.gender === "man" ? "Man" : "Woman"} · {placeOf(profile)}
        </p>
        <p>{profile.bio}</p>
        <ul className="chips dark">
          {profile.interests.map((interest) => (
            <li key={interest} className={shared.has(interest) ? "is-shared" : ""}>
              {interest}
            </li>
          ))}
        </ul>
        {shared.size > 0 ? <p className="fine">Highlighted interests are ones you share.</p> : null}
        {reporting ? (
          <div className="stack-btns">
            {REASONS.map(([id, label]) => (
              <button key={id} type="button" className="secondary" onClick={() => onReport(profile.id, id)}>
                {label}
              </button>
            ))}
            <button type="button" className="text-btn" onClick={() => setReporting(false)}>
              Cancel report
            </button>
          </div>
        ) : (
          <div className="stack-btns">
            <button type="button" className="secondary" onClick={() => onBlock(profile.id)}>
              Block {profile.name}
            </button>
            <button type="button" className="text-btn" onClick={() => setReporting(true)}>
              Report
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
