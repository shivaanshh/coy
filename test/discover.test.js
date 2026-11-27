import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { createInitialState, likedYou, profiles } from "../data/seed.js";
import {
  DiscoverError,
  PUBLIC_FIELDS,
  getFeed,
  getMatches,
  swipe,
  toPublicProfile,
} from "../lib/discover.js";

const allowed = new Set(PUBLIC_FIELDS);

function assertPublic(profile) {
  for (const key of Object.keys(profile)) {
    assert.ok(allowed.has(key), `unexpected field "${key}"`);
  }
  assert.equal(Object.hasOwn(profile, "likedYou"), false);
  assert.ok(profile.city || profile.college);
}

describe("seed", () => {
  it("has at least 30 profiles and some people who already like the user", () => {
    assert.ok(profiles.length >= 30);
    assert.ok(likedYou.length >= 5);
    const ids = new Set(profiles.map((profile) => profile.id));
    assert.equal(ids.size, profiles.length);
    for (const id of likedYou) assert.ok(ids.has(id));
    assert.equal(likedYou.includes("meera-shah"), false);
    assert.equal(likedYou.includes("arjun-mehta"), true);
  });
});

describe("feed privacy", () => {
  it("returns every unseen profile and never a liked-you flag", () => {
    const feed = getFeed(createInitialState());
    assert.equal(feed.profiles.length, profiles.length);
    assert.equal(feed.profiles[0].id, "meera-shah");
    assert.equal(feed.profiles[1].id, "arjun-mehta");
    for (const profile of feed.profiles) assertPublic(profile);
    assert.equal(JSON.stringify(feed).includes("likedYou"), false);
  });

  it("drops private fields even if they were stored on a profile", () => {
    const state = createInitialState();
    state.profiles[1] = { ...state.profiles[1], likedYou: true, phone: "999" };
    const card = getFeed(state).profiles.find((profile) => profile.id === "arjun-mehta");
    assert.deepEqual(Object.keys(card).sort(), Object.keys(toPublicProfile(state.profiles[1])).sort());
    assert.equal(card.likedYou, undefined);
    assert.equal(card.phone, undefined);
  });

  it("hides anyone who has already been swiped", () => {
    const state = createInitialState();
    const passed = swipe(state, { profileId: "meera-shah", direction: "pass" });
    const liked = swipe(passed.next, { profileId: "arjun-mehta", direction: "like" });
    const ids = getFeed(liked.next).profiles.map((profile) => profile.id);
    assert.equal(ids.includes("meera-shah"), false);
    assert.equal(ids.includes("arjun-mehta"), false);
    assert.equal(ids[0], "zoya-khan");
  });
});

describe("matching", () => {
  it("matches only when the user likes someone who already liked them", () => {
    const { result, next } = swipe(createInitialState(), {
      profileId: "arjun-mehta",
      direction: "like",
    });
    assert.equal(result.matched, true);
    assert.equal(result.match.profile.id, "arjun-mehta");
    assertPublic(result.match.profile);
    assert.equal(getMatches(next).matches.length, 1);
    assert.equal(getMatches(next).matches[0].profile.name, "Arjun Mehta");
  });

  it("does not match, or hint, when the like is not returned", () => {
    const { result, next } = swipe(createInitialState(), {
      profileId: "meera-shah",
      direction: "like",
    });
    assert.deepEqual(result, { matched: false, match: null });
    assert.equal(getMatches(next).matches.length, 0);
    assert.equal(JSON.stringify(result).includes("likedYou"), false);
  });

  it("does not reveal a like when the user passes", () => {
    const { result, next } = swipe(createInitialState(), {
      profileId: "ananya-iyer",
      direction: "pass",
    });
    assert.deepEqual(result, { matched: false, match: null });
    assert.equal(getMatches(next).matches.length, 0);
    assert.equal(
      getFeed(next).profiles.some((profile) => profile.id === "ananya-iyer"),
      false,
    );
  });

  it("lists mutual matches newest first and nobody else", () => {
    let clock = 0;
    const now = () => new Date(Date.UTC(2026, 0, 1, 0, 0, clock++));
    const first = swipe(
      createInitialState(),
      { profileId: "arjun-mehta", direction: "like" },
      now,
    );
    const second = swipe(
      first.next,
      { profileId: "mira-kapoor", direction: "like" },
      now,
    );
    const names = getMatches(second.next).matches.map((match) => match.profile.id);
    assert.deepEqual(names, ["mira-kapoor", "arjun-mehta"]);
  });

  it("does not mutate the previous state", () => {
    const state = createInitialState();
    swipe(state, { profileId: "arjun-mehta", direction: "like" });
    assert.equal(state.swipes.length, 0);
    assert.equal(state.matches.length, 0);
  });

  it("rejects a second swipe, an unknown profile, and a bad direction", () => {
    const state = createInitialState();
    const once = swipe(state, { profileId: "meera-shah", direction: "pass" });
    assert.throws(
      () => swipe(once.next, { profileId: "meera-shah", direction: "like" }),
      (error) => error instanceof DiscoverError && error.statusCode === 409,
    );
    assert.throws(
      () => swipe(state, { profileId: "nobody", direction: "like" }),
      (error) => error.statusCode === 404,
    );
    assert.throws(
      () => swipe(state, { profileId: "meera-shah", direction: "superlike" }),
      (error) => error.statusCode === 400,
    );
    assert.throws(
      () => swipe(state, ["meera-shah"]),
      (error) => error.statusCode === 400,
    );
    assert.equal(once.next.swipes.length, 1);
  });
});

describe("client bundle", () => {
  it("does not import the server seed into the UI", () => {
    const files = [
      "components/AppShell.js",
      "components/HomeScreen.js",
      "components/DiscoverScreen.js",
      "components/SwipeDeck.js",
      "components/MatchDialog.js",
      "components/MatchesView.js",
    ];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      assert.equal(source.includes("likedYou"), false, file);
      assert.equal(source.includes("data/seed"), false, file);
    }
  });
});
