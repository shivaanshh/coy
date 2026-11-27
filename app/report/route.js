import { reportProfile } from "../../lib/discover.js";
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
    return json(await updateState((state) => reportProfile(state, body)));
  } catch (error) {
    return fail(error);
  }
}
