"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ChatThread from "./ChatThread";
import FilterSheet from "./FilterSheet";
import MatchDialog from "./MatchDialog";
import MatchesView from "./MatchesView";
import ProfileSheet from "./ProfileSheet";
import SwipeDeck from "./SwipeDeck";

const DEFAULT_FILTERS = { minAge: 18, maxAge: 30, place: "", sharedOnly: false, show: "everyone" };

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

export default function DiscoverScreen({ active, onMatchingChange }) {
  const [profiles, setProfiles] = useState([]);
  const [matches, setMatches] = useState([]);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [totalUnseen, setTotalUnseen] = useState(0);
  const [canUndo, setCanUndo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [screen, setScreen] = useState("deck");
  const [activeMatch, setActiveMatch] = useState(null);
  const [detail, setDetail] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [chat, setChat] = useState(null);
  const seen = useRef(false);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError("");
    try {
      const [feedRes, matchRes, filterRes] = await Promise.all([
        fetch("/feed", { cache: "no-store" }),
        fetch("/matches", { cache: "no-store" }),
        fetch("/filters", { cache: "no-store" }),
      ]);
      if (!feedRes.ok || !matchRes.ok || !filterRes.ok) throw new Error("load failed");
      const feed = await feedRes.json();
      const matchData = await matchRes.json();
      const filterData = await filterRes.json();
      setProfiles(feed.profiles ?? []);
      setTotalUnseen(feed.totalUnseen ?? 0);
      setCanUndo(Boolean(feed.canUndo));
      setMatches(matchData.matches ?? []);
      setFilters(filterData.filters ?? DEFAULT_FILTERS);
    } catch {
      setError("Couldn't load Discover.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    const quiet = seen.current;
    seen.current = true;
    load(quiet);
  }, [active, load]);

  useEffect(() => {
    onMatchingChange(Boolean(activeMatch));
  }, [activeMatch, onMatchingChange]);

  async function onSwipe(profile, direction) {
    setStatus(direction === "like" ? `Liked ${profile.name}` : `Passed on ${profile.name}`);
    try {
      const response = await fetch("/swipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId: profile.id, direction }),
      });
      const data = await readJson(response);
      if (!response.ok) {
        if (response.status === 409) await load(true);
        setError(data.error || "Couldn't save that swipe.");
        setStatus("");
        return false;
      }
      setProfiles((current) => current.filter((item) => item.id !== profile.id));
      setTotalUnseen((count) => Math.max(0, count - 1));
      setCanUndo(true);
      if (data.matched && data.match) {
        setMatches((current) => [
          data.match,
          ...current.filter((item) => item.profile.id !== data.match.profile.id),
        ]);
        setActiveMatch(data.match);
        setStatus(`It's a match with ${profile.name}`);
      }
      setError("");
      return true;
    } catch {
      setError("Couldn't save that swipe. Try again.");
      setStatus("");
      return false;
    }
  }

  async function undo() {
    setError("");
    const response = await fetch("/undo", { method: "POST" });
    const data = await readJson(response);
    if (!response.ok) {
      setError(data.error || "Couldn't undo that.");
      return;
    }
    setStatus(`Undid your ${data.undone?.direction === "like" ? "like" : "pass"}`);
    await load(true);
  }

  async function block(profileId) {
    const response = await fetch("/block", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileId }),
    });
    if (!response.ok) {
      setError("Couldn't block that profile.");
      return;
    }
    setDetail(null);
    setChat(null);
    setStatus("Blocked. They won't show up again.");
    await load(true);
  }

  async function report(profileId, reason) {
    const response = await fetch("/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileId, reason }),
    });
    if (!response.ok) {
      setError("Couldn't send that report.");
      return;
    }
    setDetail(null);
    setStatus("Reported and blocked.");
    await load(true);
  }

  async function resetDemo() {
    if (!window.confirm("Reset the demo? This clears every swipe, match, and chat.")) return;
    setError("");
    try {
      const response = await fetch("/reset", { method: "POST" });
      if (!response.ok) throw new Error("reset failed");
      setActiveMatch(null);
      setChat(null);
      setDetail(null);
      setScreen("deck");
      setStatus("Demo reset.");
      await load();
    } catch {
      setError("Couldn't reset the demo.");
    }
  }

  function openChat(profile) {
    setActiveMatch(null);
    setChat(profile);
    setScreen("chat");
  }

  if (activeMatch) {
    return (
      <MatchDialog
        match={activeMatch}
        onKeep={() => setActiveMatch(null)}
        onMatches={() => {
          setActiveMatch(null);
          setScreen("matches");
        }}
        onChat={() => openChat(activeMatch.profile)}
      />
    );
  }

  if (chat && screen === "chat") {
    return (
      <ChatThread
        profile={chat}
        onBack={() => {
          setChat(null);
          setScreen("matches");
        }}
        onChanged={() => load(true)}
      />
    );
  }

  if (screen === "matches") {
    return (
      <MatchesView
        matches={matches}
        onBack={() => setScreen("deck")}
        onReset={resetDemo}
        onOpen={openChat}
      />
    );
  }

  const filteredOut = !loading && profiles.length === 0 && totalUnseen > 0;

  return (
    <section className="discover" aria-labelledby="discover-title">
      <h1 className="sr-only" id="discover-title">
        Discover
      </h1>
      <header className="topbar">
        <p className="mark" aria-hidden="true">
          coy<span>.</span>
        </p>
        <div className="top-actions">
          <button type="button" className="text-btn" onClick={() => setShowFilters(true)}>
            Filters
          </button>
          <button type="button" className="matches-btn" onClick={() => setScreen("matches")}>
            Matches
            <span>{matches.length}</span>
          </button>
        </div>
      </header>
      <p className="sr-only" aria-live="polite">
        {status}
      </p>
      {error ? (
        <p className="banner" role="alert">
          {error}
        </p>
      ) : null}
      {loading ? (
        <div className="deck" aria-hidden="true">
          <div className="stack">
            <div className="card skeleton" />
          </div>
        </div>
      ) : null}
      {!loading && error && profiles.length === 0 ? (
        <div className="empty">
          <button type="button" className="primary" onClick={() => load()}>
            Try again
          </button>
        </div>
      ) : null}
      {!loading && profiles.length > 0 ? (
        <SwipeDeck
          profiles={profiles}
          onSwipe={onSwipe}
          paused={Boolean(detail || showFilters)}
          onOpen={setDetail}
          onUndo={undo}
          canUndo={canUndo}
        />
      ) : null}
      {filteredOut ? (
        <div className="empty">
          <h2>No one fits</h2>
          <p>There are still people in the deck. Widen the age range or clear the city filter.</p>
          <button type="button" className="primary" onClick={() => setShowFilters(true)}>
            Edit filters
          </button>
        </div>
      ) : null}
      {!loading && !error && profiles.length === 0 && totalUnseen === 0 ? (
        <div className="empty">
          <h2>You&apos;re all caught up</h2>
          <p>
            Everyone in the deck has been swiped. Passed and liked profiles stay gone,
            including after a refresh.
          </p>
          <button type="button" className="primary" onClick={() => setScreen("matches")}>
            See matches
          </button>
          <button type="button" className="text-btn reset" onClick={resetDemo}>
            Reset demo
          </button>
        </div>
      ) : null}
      {detail ? (
        <ProfileSheet profile={detail} onClose={() => setDetail(null)} onBlock={block} onReport={report} />
      ) : null}
      {showFilters ? (
        <FilterSheet
          filters={filters}
          onClose={() => setShowFilters(false)}
          onSave={async (next) => {
            setFilters(next);
            setShowFilters(false);
            await load(true);
          }}
        />
      ) : null}
    </section>
  );
}
