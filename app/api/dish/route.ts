import { dishPhoto } from "@/lib/open-data";
import { cached, failed } from "@/lib/server/net";

/** Finds a photo for a dish that isn't in our own set. */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 60);
  if (q.length < 2) return failed("Type a dish", 400);
  try { return cached(await dishPhoto(q), 604_800); } catch { return failed("No photo found"); }
}
