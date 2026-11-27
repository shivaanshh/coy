"use client";

import { useState } from "react";

export default function FilterSheet({ filters, onClose, onSave }) {
  const [draft, setDraft] = useState(filters);
  const [error, setError] = useState("");

  async function save() {
    setError("");
    const next = {
      minAge: Number(draft.minAge),
      maxAge: Number(draft.maxAge),
      place: draft.place ?? "",
      sharedOnly: draft.sharedOnly === true,
      show: draft.show || "everyone",
    };
    const response = await fetch("/filters", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(data.error || "Couldn't save filters.");
      return;
    }
    onSave(data.filters);
  }

  return (
    <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="filter-title">
      <header className="topbar">
        <button type="button" className="text-btn" onClick={onClose}>
          Close
        </button>
        <h2 id="filter-title">Filters</h2>
        <span className="topbar-side" />
      </header>
      <form
        className="sheet-body"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <fieldset className="choice">
          <legend>Show me</legend>
          {[
            ["everyone", "Everyone"],
            ["women", "Women"],
            ["men", "Men"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={(draft.show || "everyone") === value}
              onClick={() => setDraft({ ...draft, show: value })}
            >
              {label}
            </button>
          ))}
        </fieldset>
        <label>
          Minimum age
          <input
            type="number"
            min="18"
            max="99"
            value={draft.minAge}
            onChange={(event) => setDraft({ ...draft, minAge: event.target.value })}
          />
        </label>
        <label>
          Maximum age
          <input
            type="number"
            min="18"
            max="99"
            value={draft.maxAge}
            onChange={(event) => setDraft({ ...draft, maxAge: event.target.value })}
          />
        </label>
        <label>
          City or college
          <input
            type="text"
            placeholder="Mumbai, Ashoka..."
            value={draft.place}
            onChange={(event) => setDraft({ ...draft, place: event.target.value })}
          />
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={draft.sharedOnly === true}
            onChange={(event) => setDraft({ ...draft, sharedOnly: event.target.checked })}
          />
          Only people who share an interest
        </label>
        {error ? (
          <p className="banner" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="primary">
          Apply filters
        </button>
      </form>
    </section>
  );
}
