"use client";

import { useCallback, useEffect, useState } from "react";

function placeOf(profile) {
  return [profile.college, profile.city].filter(Boolean).join(" · ");
}

function Photo({ src, className }) {
  if (!src) return <div className={className} aria-hidden="true" />;
  return <img className={className} src={src} alt="" />;
}

const SHOW = [
  ["everyone", "Everyone"],
  ["women", "Women"],
  ["men", "Men"],
];

const EMPTY_ME = {
  name: "",
  age: 22,
  bio: "",
  city: "",
  college: "",
  interests: [],
  photo: "",
};

export default function HomeScreen({ active }) {
  const [left, setLeft] = useState(0);
  const [matches, setMatches] = useState([]);
  const [me, setMe] = useState(EMPTY_ME);
  const [blocks, setBlocks] = useState([]);
  const [filters, setFilters] = useState({ minAge: 18, maxAge: 30, place: "", sharedOnly: false, show: "everyone" });
  const [editing, setEditing] = useState(false);
  const [interest, setInterest] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [feedRes, matchRes, meRes, blockRes, filterRes] = await Promise.all([
        fetch("/feed", { cache: "no-store" }),
        fetch("/matches", { cache: "no-store" }),
        fetch("/me", { cache: "no-store" }),
        fetch("/blocks", { cache: "no-store" }),
        fetch("/filters", { cache: "no-store" }),
      ]);
      if (!feedRes.ok || !matchRes.ok || !meRes.ok || !blockRes.ok || !filterRes.ok) {
        throw new Error("load failed");
      }
      const feed = await feedRes.json();
      const matchData = await matchRes.json();
      const meData = await meRes.json();
      const blockData = await blockRes.json();
      const filterData = await filterRes.json();
      setLeft(feed.profiles?.length ?? 0);
      setMatches(matchData.matches ?? []);
      setMe(meData.me ?? EMPTY_ME);
      setBlocks(blockData.blocks ?? []);
      setFilters(filterData.filters);
    } catch {
      setError("Couldn't load Home.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (active) load();
  }, [active, load]);

  async function save(event) {
    event.preventDefault();
    setError("");
    const response = await fetch("/me", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(me),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(data.error || "Couldn't save your profile.");
      return;
    }
    setMe(data.me);
    setEditing(false);
  }

  function addInterest() {
    const next = interest.trim();
    if (!next || me.interests.includes(next) || me.interests.length >= 8) return;
    setMe({ ...me, interests: [...me.interests, next] });
    setInterest("");
  }

  async function chooseShow(show) {
    setError("");
    const next = { ...filters, show };
    const response = await fetch("/filters", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(data.error || "Couldn't save that preference.");
      return;
    }
    setFilters(data.filters);
    await load();
  }

  async function unblock(profileId) {
    const response = await fetch("/unblock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileId }),
    });
    if (!response.ok) {
      setError("Couldn't unblock.");
      return;
    }
    await load();
  }

  return (
    <section className="home-screen" aria-labelledby="home-title">
      <header className="topbar">
        <h1 className="mark" id="home-title">
          coy<span>.</span>
        </h1>
        <button type="button" className="text-btn" onClick={() => setEditing((open) => !open)}>
          {editing ? "Close" : "Edit profile"}
        </button>
      </header>
      <div className="home-body">
        {editing ? (
          <form className="profile-form" onSubmit={save}>
            <Photo className="me-photo" src={me.photo} />
            <label>
              Name
              <input value={me.name} onChange={(event) => setMe({ ...me, name: event.target.value })} />
            </label>
            <label>
              Age
              <input
                type="number"
                min="18"
                max="99"
                value={me.age}
                onChange={(event) => setMe({ ...me, age: Number(event.target.value) })}
              />
            </label>
            <label>
              Bio
              <textarea value={me.bio} onChange={(event) => setMe({ ...me, bio: event.target.value })} />
            </label>
            <label>
              City
              <input value={me.city} onChange={(event) => setMe({ ...me, city: event.target.value })} />
            </label>
            <label>
              College
              <input value={me.college} onChange={(event) => setMe({ ...me, college: event.target.value })} />
            </label>
            <p className="fine">Interests are how shared highlights get calculated.</p>
            <ul className="chips dark">
              {me.interests.map((item) => (
                <li key={item}>
                  {item}
                  <button
                    type="button"
                    aria-label={`Remove ${item}`}
                    onClick={() => setMe({ ...me, interests: me.interests.filter((interest) => interest !== item) })}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
            <div className="interest-add">
              <input
                value={interest}
                placeholder="Add an interest"
                onChange={(event) => setInterest(event.target.value)}
              />
              <button type="button" className="secondary" onClick={addInterest}>
                Add
              </button>
            </div>
            {error ? (
              <p className="banner" role="alert">
                {error}
              </p>
            ) : null}
            <button type="submit" className="primary">
              Save profile
            </button>
          </form>
        ) : (
          <>
            <div className="me-row">
              <Photo className="me-photo" src={me.photo} />
              <div>
                <p className="eyebrow">You</p>
                <h2>{me.name ? `${me.name}, ${me.age}` : "Your profile"}</h2>
                <p className="lede">{[me.college, me.city].filter(Boolean).join(" · ")}</p>
              </div>
            </div>
            <p className="lede">{me.bio}</p>
            <p className="eyebrow">Your deck</p>
            <h2>{loading ? "Loading people" : `${left} still to see`}</h2>
            <p className="lede">
              Open Discover and swipe. A match shows up here only when you both like each other.
            </p>
            <p className="eyebrow">Show me</p>
            <div className="choice" role="group" aria-label="Show me">
              {SHOW.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={(filters.show || "everyone") === value}
                  onClick={() => chooseShow(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            {error ? (
              <p className="banner" role="alert">
                {error}
              </p>
            ) : null}
            <h3>Matches</h3>
            {matches.length === 0 ? (
              <p className="lede">No mutual likes yet.</p>
            ) : (
              <ul className="match-list home-matches">
                {matches.map((match) => (
                  <li key={match.profile.id}>
                    <img src={match.profile.photo} alt="" />
                    <div>
                      <strong>
                        {match.profile.name}, {match.profile.age}
                      </strong>
                      <span>{placeOf(match.profile)}</span>
                      <em>{match.lastMessage || "It's mutual"}</em>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {blocks.length > 0 ? (
              <>
                <h3>Blocked</h3>
                <ul className="match-list home-matches">
                  {blocks.map((profile) => (
                    <li key={profile.id}>
                      <img src={profile.photo} alt="" />
                      <div>
                        <strong>{profile.name}</strong>
                        <button type="button" className="text-btn" onClick={() => unblock(profile.id)}>
                          Unblock
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
