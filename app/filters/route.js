import { updateFilters } from "../../lib/discover.js";
import { fail, json } from "../../lib/http.js";
import { readState, updateState } from "../../lib/store.js";

export const dynamic = "force-dynamic";

export function GET() {
  return json({ filters: readState().filters });
}

export async function PUT(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Send a JSON body." }, 400);
  }
  try {
    return json(await updateState((state) => updateFilters(state, body)));
  } catch (error) {
    return fail(error);
  }
}
