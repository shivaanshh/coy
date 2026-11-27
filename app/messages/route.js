import { listMessages, sendMessage } from "../../lib/discover.js";
import { fail, json } from "../../lib/http.js";
import { readState, updateState } from "../../lib/store.js";

export const dynamic = "force-dynamic";

export function GET(request) {
  const profileId = new URL(request.url).searchParams.get("profileId") ?? "";
  try {
    return json(listMessages(readState(), profileId));
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Send a JSON body." }, 400);
  }
  try {
    return json(await updateState((state) => sendMessage(state, body)));
  } catch (error) {
    return fail(error);
  }
}
