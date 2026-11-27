import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createInitialState } from "../data/seed.js";
import {
  DiscoverError,
  blockProfile,
  getFeed,
  getMatches,
  listMessages,
  reportProfile,
  sendMessage,
  swipe,
  undoSwipe,
  unmatch,
  updateFilters,
} from "../lib/discover.js";

describe("filters", () => {
  it("narrows the deck by place and still hides who already liked you", () => {
    const state = createInitialState();
    const filtered = updateFilters(state, { minAge: 18, maxAge: 30, place: "Mumbai", sharedOnly: false });
    const feed = getFeed(filtered.next);
    assert.ok(feed.profiles.length < state.profiles.length);
    assert.ok(feed.profiles.some((profile) => profile.id === "meera-shah"));
    assert.equal(JSON.stringify(feed).includes("likedYou"), false);
    for (const profile of feed.profiles) {
      const haystack = `${profile.city ?? ""} ${profile.college ?? ""}`;
      assert.match(haystack, /Mumbai/i);
    }
  });

  it("can keep only people who share an interest", () => {
    const state = createInitialState();
    const filtered = updateFilters(state, { minAge: 18, maxAge: 30, place: "", sharedOnly: true });
    const feed = getFeed(filtered.next);
    assert.ok(feed.profiles.every((profile) => profile.sharedInterests.length > 0));
    assert.equal(feed.profiles.some((profile) => profile.id === "kabir-nair"), false);
    assert.equal(JSON.stringify(feed).includes("likedYou"), false);
  });

  it("filters the deck by gender preference without revealing likes", () => {
    const women = updateFilters(createInitialState(), {
      minAge: 18,
      maxAge: 30,
      place: "",
      sharedOnly: false,
      show: "women",
    });
    const feed = getFeed(women.next);
    assert.ok(feed.profiles.length > 0);
    assert.ok(feed.profiles.every((profile) => profile.gender === "woman"));
    assert.equal(feed.profiles.some((profile) => profile.id === "arjun-mehta"), false);
    assert.equal(JSON.stringify(feed).includes("likedYou"), false);
  });

  it("rejects an impossible age range", () => {
    assert.throws(
      () => updateFilters(createInitialState(), { minAge: 30, maxAge: 18, place: "", sharedOnly: false }),
      (error) => error instanceof DiscoverError && error.statusCode === 400,
    );
  });
});

describe("undo, block, and chat", () => {
  it("undoes a mutual like without revealing that they still like you", () => {
    const liked = swipe(createInitialState(), { profileId: "arjun-mehta", direction: "like" });
    assert.equal(getMatches(liked.next).matches.length, 1);
    const undone = undoSwipe(liked.next);
    assert.equal(undone.result.undone.direction, "like");
    assert.equal(undone.result.undone.profile.id, "arjun-mehta");
    assert.equal(JSON.stringify(undone.result).includes("likedYou"), false);
    assert.equal(getMatches(undone.next).matches.length, 0);
    assert.equal(getFeed(undone.next).profiles.some((profile) => profile.id === "arjun-mehta"), true);
  });

  it("blocks someone out of the feed and out of matches", () => {
    const liked = swipe(createInitialState(), { profileId: "arjun-mehta", direction: "like" });
    const blocked = blockProfile(liked.next, { profileId: "arjun-mehta" });
    assert.equal(getFeed(blocked.next).profiles.some((profile) => profile.id === "arjun-mehta"), false);
    assert.equal(getMatches(blocked.next).matches.length, 0);
    assert.throws(
      () => swipe(blocked.next, { profileId: "arjun-mehta", direction: "like" }),
      (error) => error.statusCode === 409,
    );
  });

  it("refuses a message until the like is mutual", () => {
    assert.throws(
      () => sendMessage(createInitialState(), { profileId: "arjun-mehta", body: "hey" }),
      (error) => error.statusCode === 403,
    );
  });

  it("lets a match exchange messages, then closes the chat on unmatch", () => {
    const liked = swipe(createInitialState(), { profileId: "mira-kapoor", direction: "like" });
    const sent = sendMessage(liked.next, { profileId: "mira-kapoor", body: "Coffee this week?" });
    assert.equal(sent.result.messages.length, 2);
    assert.equal(sent.result.messages[0].from, "me");
    assert.equal(sent.result.messages[1].from, "them");
    assert.equal(listMessages(sent.next, "mira-kapoor").messages.length, 2);
    const removed = unmatch(sent.next, { profileId: "mira-kapoor" });
    assert.equal(getMatches(removed.next).matches.length, 0);
    assert.throws(() => listMessages(removed.next, "mira-kapoor"), (error) => error.statusCode === 403);
    assert.equal(getFeed(removed.next).profiles.some((profile) => profile.id === "mira-kapoor"), false);
  });

  it("requires a real report reason and then hides the profile", () => {
    const state = createInitialState();
    assert.throws(
      () => reportProfile(state, { profileId: "zoya-khan", reason: "vibes" }),
      (error) => error.statusCode === 400,
    );
    const reported = reportProfile(state, { profileId: "zoya-khan", reason: "fake" });
    assert.equal(reported.result.reported, true);
    assert.equal(getFeed(reported.next).profiles.some((profile) => profile.id === "zoya-khan"), false);
    assert.equal(reported.next.reports[0].reason, "fake");
  });
});
