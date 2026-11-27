import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { likedYou, profiles } from "../data/seed.js";
import { PUBLIC_FIELDS } from "../lib/discover.js";
import { readState, updateState } from "../lib/store.js";
import { swipe } from "../lib/discover.js";

const dir = mkdtempSync(path.join(tmpdir(), "coy-api-"));
const file = path.join(dir, "db.json");
process.env.DISCOVER_DB = file;

const { GET: getFeed } = await import("../app/feed/route.js");
const { POST: postSwipe } = await import("../app/swipe/route.js");
const { GET: getMatches } = await import("../app/matches/route.js");
const { POST: postReset } = await import("../app/reset/route.js");

after(() => {
  rmSync(dir, { recursive: true, force: true });
});

async function bodyOf(responsePromise) {
  const response = await responsePromise;
  return { status: response.status, body: await response.json() };
}

describe("HTTP API", { concurrency: 1 }, () => {
  it("serves a feed with no incoming-like data", async () => {
    const { status, body } = await bodyOf(getFeed());
    assert.equal(status, 200);
    assert.equal(body.profiles.length, profiles.length);
    const allowed = new Set(PUBLIC_FIELDS);
    for (const profile of body.profiles) {
      for (const key of Object.keys(profile)) assert.ok(allowed.has(key));
    }
    const raw = JSON.stringify(body);
    assert.equal(raw.includes("likedYou"), false);
    assert.equal(body.profiles.some((profile) => profile.id === "arjun-mehta"), true);
    assert.equal(likedYou.includes("arjun-mehta"), true);
  });

  it("records a pass and keeps it out of the next feed and out of matches", async () => {
    const swipeResponse = await bodyOf(
      postSwipe(new Request("http://local/swipe", {
        method: "POST",
        body: JSON.stringify({ profileId: "ananya-iyer", direction: "pass" }),
      })),
    );
    assert.equal(swipeResponse.status, 200);
    assert.deepEqual(swipeResponse.body, { matched: false, match: null });

    const feed = await bodyOf(getFeed());
    assert.equal(feed.body.profiles.some((profile) => profile.id === "ananya-iyer"), false);

    const matches = await bodyOf(getMatches());
    assert.deepEqual(matches.body, { matches: [] });

    const again = await bodyOf(getFeed());
    assert.equal(again.body.profiles.some((profile) => profile.id === "ananya-iyer"), false);
  });

  it("creates a match only for a mutual like and persists it", async () => {
    const swipeResponse = await bodyOf(
      postSwipe(new Request("http://local/swipe", {
        method: "POST",
        body: JSON.stringify({ profileId: "arjun-mehta", direction: "like" }),
      })),
    );
    assert.equal(swipeResponse.status, 200);
    assert.equal(swipeResponse.body.matched, true);
    assert.equal(swipeResponse.body.match.profile.name, "Arjun Mehta");
    assert.equal(JSON.stringify(swipeResponse.body).includes("likedYou"), false);

    const stored = readState(file);
    assert.equal(stored.matches.length, 1);
    assert.equal(stored.swipes.some((item) => item.profileId === "arjun-mehta"), true);

    const matches = await bodyOf(getMatches());
    assert.equal(matches.body.matches.length, 1);
    assert.equal(matches.body.matches[0].profile.id, "arjun-mehta");
  });

  it("keeps a one-sided like private", async () => {
    const swipeResponse = await bodyOf(
      postSwipe(new Request("http://local/swipe", {
        method: "POST",
        body: JSON.stringify({ profileId: "meera-shah", direction: "like" }),
      })),
    );
    assert.deepEqual(swipeResponse.body, { matched: false, match: null });
    const matches = await bodyOf(getMatches());
    assert.equal(
      matches.body.matches.some((match) => match.profile.id === "meera-shah"),
      false,
    );
  });

  it("rejects a duplicate swipe and a bad body", async () => {
    const duplicate = await bodyOf(
      postSwipe(new Request("http://local/swipe", {
        method: "POST",
        body: JSON.stringify({ profileId: "meera-shah", direction: "pass" }),
      })),
    );
    assert.equal(duplicate.status, 409);

    const bad = await bodyOf(
      postSwipe(new Request("http://local/swipe", {
        method: "POST",
        body: "not-json",
        headers: { "Content-Type": "application/json" },
      })),
    );
    assert.equal(bad.status, 400);
  });

  it("does not lose swipes that arrive together", async () => {
    const current = readState(file);
    const results = await Promise.all([
      updateState((state) => swipe(state, { profileId: "zoya-khan", direction: "pass" }), file),
      updateState((state) => swipe(state, { profileId: "kabir-nair", direction: "like" }), file),
    ]);
    assert.equal(results.filter(Boolean).length, 2);
    const stored = readState(file);
    const ids = stored.swipes.map((item) => item.profileId);
    assert.equal(ids.includes("zoya-khan"), true);
    assert.equal(ids.includes("kabir-nair"), true);
    assert.ok(stored.swipes.length >= current.swipes.length + 2);
  });

  it("resets the deck", async () => {
    const reset = await bodyOf(postReset());
    assert.equal(reset.status, 200);
    assert.deepEqual(reset.body, { ok: true });
    const feed = await bodyOf(getFeed());
    assert.equal(feed.body.profiles.length, profiles.length);
    const matches = await bodyOf(getMatches());
    assert.deepEqual(matches.body.matches, []);
  });
});
