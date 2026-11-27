import { createInitialState } from "../../data/seed.js";
import { resetState } from "../../lib/discover.js";
import { fail, json } from "../../lib/http.js";
import { updateState } from "../../lib/store.js";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const result = await updateState(() => resetState(createInitialState()));
    return json(result);
  } catch (error) {
    return fail(error);
  }
}
