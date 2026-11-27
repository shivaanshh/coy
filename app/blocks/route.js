import { listBlocks } from "../../lib/discover.js";
import { json } from "../../lib/http.js";
import { readState } from "../../lib/store.js";

export const dynamic = "force-dynamic";

export function GET() {
  return json(listBlocks(readState()));
}
