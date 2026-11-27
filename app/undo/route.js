import { undoSwipe } from "../../lib/discover.js";
import { fail, json } from "../../lib/http.js";
import { updateState } from "../../lib/store.js";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    return json(await updateState((state) => undoSwipe(state)));
  } catch (error) {
    return fail(error);
  }
}
