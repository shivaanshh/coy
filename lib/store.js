import { copyFileSync, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createInitialState } from "../data/seed.js";
import { withDefaults } from "./discover.js";

const chains = new Map();

export function dbFile() {
  return process.env.DISCOVER_DB || path.join(process.cwd(), "data", "db.json");
}

export function writeState(file, state) {
  mkdirSync(path.dirname(file), { recursive: true });
  const payload = JSON.stringify(state);
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, payload);
  try {
    copyFileSync(tmp, file);
  } finally {
    try {
      unlinkSync(tmp);
    } catch {
      // The real file is already written.
    }
  }
}

export function readState(file = dbFile()) {
  if (!existsSync(file)) {
    const initial = createInitialState();
    writeState(file, initial);
    return initial;
  }
  const raw = readFileSync(file, "utf8").trim();
  if (!raw) {
    const initial = createInitialState();
    writeState(file, initial);
    return initial;
  }
  try {
    return withDefaults(JSON.parse(raw));
  } catch {
    const initial = createInitialState();
    writeState(file, initial);
    return initial;
  }
}

// One queue per file so two swipes can't overwrite each other.
export function updateState(mutator, file = dbFile()) {
  const previous = chains.get(file) ?? Promise.resolve();
  const run = previous.then(() => {
    const state = readState(file);
    const outcome = mutator(state);
    if (outcome?.next) writeState(file, outcome.next);
    return outcome.result;
  });
  chains.set(
    file,
    run.then(
      () => {},
      () => {},
    ),
  );
  return run;
}
