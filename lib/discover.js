import { createInitialState } from "../data/seed.js";

export class DiscoverError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = "DiscoverError";
    this.statusCode = statusCode;
  }
}

export const PUBLIC_FIELDS = [
  "id",
  "name",
  "age",
  "photo",
  "bio",
  "city",
  "college",
  "interests",
  "sharedInterests",
  "gender",
];

export const REPORT_REASONS = ["fake", "harassment", "spam", "underage"];

// Incoming likes live on the server state, never on a profile we send out.
// A match is the only response that reveals anything, and only about that person.
export function toPublicProfile(profile, me) {
  const mine = new Set(me?.interests ?? []);
  const card = {
    id: profile.id,
    name: profile.name,
    age: profile.age,
    photo: profile.photo,
    bio: profile.bio,
    interests: [...profile.interests],
    sharedInterests: profile.interests.filter((interest) => mine.has(interest)),
    gender: profile.gender === "man" ? "man" : "woman",
  };
  if (profile.city) card.city = profile.city;
  if (profile.college) card.college = profile.college;
  return card;
}

function hiddenIds(state) {
  return new Set([...(state.swipes ?? []).map((swipe) => swipe.profileId), ...(state.blocks ?? [])]);
}

function passesFilters(profile, state) {
  const filters = state.filters ?? { minAge: 18, maxAge: 99, place: "", sharedOnly: false };
  if (profile.age < filters.minAge || profile.age > filters.maxAge) return false;
  const place = (filters.place ?? "").trim().toLowerCase();
  if (place) {
    const haystack = `${profile.city ?? ""} ${profile.college ?? ""}`.toLowerCase();
    if (!haystack.includes(place)) return false;
  }
  if (filters.sharedOnly && toPublicProfile(profile, state.me).sharedInterests.length === 0) {
    return false;
  }
  if (filters.show === "women" && profile.gender !== "woman") return false;
  if (filters.show === "men" && profile.gender !== "man") return false;
  return true;
}

export function getFeed(state) {
  const hidden = hiddenIds(state);
  const unseen = state.profiles.filter((profile) => !hidden.has(profile.id));
  return {
    profiles: unseen.filter((profile) => passesFilters(profile, state)).map((profile) => toPublicProfile(profile, state.me)),
    totalUnseen: unseen.length,
    canUndo: (state.swipes ?? []).length > 0,
  };
}

export function getMatches(state) {
  const byId = new Map(state.profiles.map((profile) => [profile.id, profile]));
  const matches = state.matches
    .map((match) => {
      const profile = byId.get(match.profileId);
      if (!profile || (state.blocks ?? []).includes(match.profileId)) return null;
      const thread = (state.messages ?? []).filter((message) => message.profileId === match.profileId);
      const last = thread[thread.length - 1];
      return {
        matchedAt: match.createdAt,
        profile: toPublicProfile(profile, state.me),
        lastMessage: last?.body ?? null,
      };
    })
    .filter(Boolean)
    .sort((a, b) => (a.matchedAt < b.matchedAt ? 1 : -1));

  return { matches };
}

export function swipe(state, input, now = () => new Date()) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new DiscoverError(400, "Body must be a JSON object.");
  }

  const { profileId, direction } = input;
  if (direction !== "like" && direction !== "pass") {
    throw new DiscoverError(400, "direction must be like or pass.");
  }
  if (typeof profileId !== "string" || profileId.length === 0) {
    throw new DiscoverError(400, "profileId is required.");
  }

  const profile = state.profiles.find((item) => item.id === profileId);
  if (!profile) throw new DiscoverError(404, "Profile not found.");
  if ((state.blocks ?? []).includes(profileId)) {
    throw new DiscoverError(409, "That profile is blocked.");
  }
  if (state.swipes.some((item) => item.profileId === profileId)) {
    throw new DiscoverError(409, "Already swiped.");
  }

  const createdAt = now().toISOString();
  const swipes = [...state.swipes, { profileId, direction, createdAt }];
  let matches = state.matches;
  const mutual = direction === "like" && state.likedYou.includes(profileId);

  if (mutual) {
    matches = [...state.matches, { profileId, createdAt }];
  }

  return {
    next: { ...state, swipes, matches },
    result: {
      matched: mutual,
      match: mutual
        ? { matchedAt: createdAt, profile: toPublicProfile(profile, state.me), lastMessage: null }
        : null,
    },
  };
}

export function resetState(initial) {
  return { next: initial, result: { ok: true } };
}

export function withDefaults(state) {
  const fresh = createInitialState();
  return {
    ...fresh,
    ...state,
    profiles: (state.profiles?.length ? state.profiles : fresh.profiles).map((profile) => ({
      ...profile,
      gender: profile.gender || fresh.profiles.find((item) => item.id === profile.id)?.gender || "woman",
    })),
    likedYou: state.likedYou ?? fresh.likedYou,
    swipes: state.swipes ?? [],
    matches: state.matches ?? [],
    blocks: state.blocks ?? [],
    reports: state.reports ?? [],
    messages: state.messages ?? [],
    me: { ...fresh.me, ...(state.me ?? {}) },
    filters: { ...fresh.filters, ...(state.filters ?? {}) },
  };
}

function requireObject(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new DiscoverError(400, "Body must be a JSON object.");
  }
}

function requireProfile(state, profileId) {
  if (typeof profileId !== "string" || profileId.length === 0) {
    throw new DiscoverError(400, "profileId is required.");
  }
  const profile = state.profiles.find((item) => item.id === profileId);
  if (!profile) throw new DiscoverError(404, "Profile not found.");
  return profile;
}

function textField(value, min, max, label) {
  if (typeof value !== "string") throw new DiscoverError(400, `${label} must be text.`);
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    throw new DiscoverError(400, `${label} must be ${min}-${max} characters.`);
  }
  return trimmed;
}

export function updateFilters(state, input) {
  requireObject(input);
  const minAge = Number(input.minAge);
  const maxAge = Number(input.maxAge);
  if (!Number.isInteger(minAge) || !Number.isInteger(maxAge) || minAge < 18 || maxAge > 99 || minAge > maxAge) {
    throw new DiscoverError(400, "Age range must be between 18 and 99.");
  }
  const place = typeof input.place === "string" ? input.place.trim().slice(0, 40) : "";
  const show = input.show ?? "everyone";
  if (!["everyone", "women", "men"].includes(show)) {
    throw new DiscoverError(400, "Show must be everyone, women, or men.");
  }
  const filters = { minAge, maxAge, place, sharedOnly: input.sharedOnly === true, show };
  return { next: { ...state, filters }, result: { filters } };
}

export function updateMe(state, input) {
  requireObject(input);
  const name = textField(input.name, 1, 40, "Name");
  const age = Number(input.age);
  if (!Number.isInteger(age) || age < 18 || age > 99) {
    throw new DiscoverError(400, "Age must be 18 to 99.");
  }
  const bio = textField(input.bio ?? "", 0, 280, "Bio");
  const city = textField(input.city ?? "", 0, 40, "City");
  const college = textField(input.college ?? "", 0, 60, "College");
  if (!Array.isArray(input.interests) || input.interests.length < 1 || input.interests.length > 8) {
    throw new DiscoverError(400, "Add between 1 and 8 interests.");
  }
  const interests = input.interests.map((interest) => textField(interest, 1, 24, "Interest"));
  let gender = state.me.gender === "man" ? "man" : "woman";
  if (input.gender != null) {
    if (input.gender !== "woman" && input.gender !== "man") {
      throw new DiscoverError(400, "Gender must be woman or man.");
    }
    gender = input.gender;
  }
  let photo = state.me.photo;
  if (typeof input.photo === "string" && input.photo.startsWith("https://")) {
    photo = input.photo.slice(0, 300);
  }
  const me = { ...state.me, name, age, bio, city, college, interests, photo, gender };
  return { next: { ...state, me }, result: { me } };
}

export function undoSwipe(state) {
  const swipes = state.swipes ?? [];
  if (swipes.length === 0) throw new DiscoverError(409, "Nothing to undo.");
  const last = swipes[swipes.length - 1];
  const profile = state.profiles.find((item) => item.id === last.profileId);
  const next = {
    ...state,
    swipes: swipes.slice(0, -1),
    matches: (state.matches ?? []).filter((match) => match.profileId !== last.profileId),
    messages: (state.messages ?? []).filter((message) => message.profileId !== last.profileId),
  };
  return {
    next,
    result: {
      undone: {
        direction: last.direction,
        profile: profile ? toPublicProfile(profile, state.me) : null,
      },
    },
  };
}

export function blockProfile(state, input) {
  requireObject(input);
  const profile = requireProfile(state, input.profileId);
  if ((state.blocks ?? []).includes(profile.id)) {
    throw new DiscoverError(409, "Already blocked.");
  }
  return {
    next: {
      ...state,
      blocks: [...(state.blocks ?? []), profile.id],
      matches: (state.matches ?? []).filter((match) => match.profileId !== profile.id),
      messages: (state.messages ?? []).filter((message) => message.profileId !== profile.id),
    },
    result: { blocked: toPublicProfile(profile, state.me) },
  };
}

export function unblockProfile(state, input) {
  requireObject(input);
  if (typeof input.profileId !== "string" || !(state.blocks ?? []).includes(input.profileId)) {
    throw new DiscoverError(404, "That profile is not blocked.");
  }
  return {
    next: { ...state, blocks: state.blocks.filter((id) => id !== input.profileId) },
    result: { ok: true },
  };
}

export function listBlocks(state) {
  const blocked = new Set(state.blocks ?? []);
  return {
    blocks: state.profiles
      .filter((profile) => blocked.has(profile.id))
      .map((profile) => toPublicProfile(profile, state.me)),
  };
}

export function unmatch(state, input) {
  requireObject(input);
  const profile = requireProfile(state, input.profileId);
  if (!(state.matches ?? []).some((match) => match.profileId === profile.id)) {
    throw new DiscoverError(404, "No match with that profile.");
  }
  const swipes = (state.swipes ?? []).some((swipe) => swipe.profileId === profile.id)
    ? state.swipes.map((swipe) =>
        swipe.profileId === profile.id ? { ...swipe, direction: "pass" } : swipe,
      )
    : [...(state.swipes ?? []), { profileId: profile.id, direction: "pass", createdAt: new Date().toISOString() }];
  return {
    next: {
      ...state,
      swipes,
      matches: state.matches.filter((match) => match.profileId !== profile.id),
      messages: (state.messages ?? []).filter((message) => message.profileId !== profile.id),
    },
    result: { ok: true },
  };
}

export function reportProfile(state, input, now = () => new Date()) {
  requireObject(input);
  const profile = requireProfile(state, input.profileId);
  if (!REPORT_REASONS.includes(input.reason)) {
    throw new DiscoverError(400, "Pick a report reason.");
  }
  const reports = [
    ...(state.reports ?? []),
    { profileId: profile.id, reason: input.reason, createdAt: now().toISOString() },
  ];
  const blocked = (state.blocks ?? []).includes(profile.id)
    ? state.blocks
    : [...(state.blocks ?? []), profile.id];
  return {
    next: {
      ...state,
      reports,
      blocks: blocked,
      matches: (state.matches ?? []).filter((match) => match.profileId !== profile.id),
      messages: (state.messages ?? []).filter((message) => message.profileId !== profile.id),
    },
    result: { reported: true },
  };
}

function assertMatched(state, profileId) {
  const profile = requireProfile(state, profileId);
  if (!(state.matches ?? []).some((match) => match.profileId === profile.id)) {
    throw new DiscoverError(403, "You can only message a mutual match.");
  }
  return profile;
}

export function listMessages(state, profileId) {
  assertMatched(state, profileId);
  const messages = (state.messages ?? [])
    .filter((message) => message.profileId === profileId)
    .map(({ id, body, from, createdAt }) => ({ id, body, from, createdAt }));
  return { messages };
}

const REPLIES = [
  "Okay, I'm smiling at my phone now.",
  "Tell me the last good thing you ate.",
  "We should actually do that.",
  "Say less. I'm in.",
];

export function sendMessage(state, input, now = () => new Date()) {
  requireObject(input);
  const profile = assertMatched(state, input.profileId);
  const body = textField(input.body, 1, 500, "Message");
  const createdAt = now().toISOString();
  const replyAt = new Date(now().getTime() + 1000).toISOString();
  const mine = { id: `m-${createdAt}`, profileId: profile.id, body, from: "me", createdAt };
  const reply = {
    id: `t-${replyAt}`,
    profileId: profile.id,
    body: REPLIES[body.length % REPLIES.length],
    from: "them",
    createdAt: replyAt,
  };
  return {
    next: { ...state, messages: [...(state.messages ?? []), mine, reply] },
    result: { messages: [mine, reply].map(({ id, body: text, from, createdAt: at }) => ({ id, body: text, from, createdAt: at })) },
  };
}
