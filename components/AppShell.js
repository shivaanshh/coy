"use client";

import { useState } from "react";
import DiscoverScreen from "./DiscoverScreen";
import HomeScreen from "./HomeScreen";

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DiscoverIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect
        x="3"
        y="5"
        width="12"
        height="16"
        rx="2.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M9 7.5h8.2A2.3 2.3 0 0 1 19.5 9.8V18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function AppShell() {
  const [tab, setTab] = useState("discover");
  const [matching, setMatching] = useState(false);

  return (
    <div className="app-shell">
      <div className="stage">
        <div className={tab === "home" && !matching ? "slot" : "slot is-hidden"}>
          <HomeScreen active={tab === "home" && !matching} />
        </div>
        <div className={tab === "discover" || matching ? "slot" : "slot is-hidden"}>
          <DiscoverScreen
            active={tab === "discover" && !matching}
            onMatchingChange={setMatching}
          />
        </div>
      </div>
      {matching ? null : (
        <nav className="tabs" aria-label="Primary">
          <button
            type="button"
            aria-current={tab === "home" ? "page" : undefined}
            onClick={() => setTab("home")}
          >
            <HomeIcon />
            Home
          </button>
          <button
            type="button"
            aria-current={tab === "discover" ? "page" : undefined}
            onClick={() => setTab("discover")}
          >
            <DiscoverIcon />
            Discover
          </button>
        </nav>
      )}
    </div>
  );
}
