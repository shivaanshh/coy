import { swipe } from "../../lib/discover.js";
import { fail, json } from "../../lib/http.js";
import { updateState } from "../../lib/store.js";

export const dynamic = "force-dynamic";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Send a JSON body." }, 400);
  }

  try {
    const result = await updateState((state) => swipe(state, body));
    return json(result);
  } catch (error) {
    return fail(error);
  }
}
