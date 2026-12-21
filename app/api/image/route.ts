import { failed, fetchPublic } from "@/lib/server/net";

/** Loads a picture dragged in from another website, which the browser itself isn't allowed to read. */
export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get("url") ?? "";
  try {
    const r = await fetchPublic(url, { maxBytes: 15_000_000, accept: "image/*" });
    const type = r.type.split(";")[0].trim().toLowerCase();
    if (!type.startsWith("image/")) return failed("That link isn’t a picture", 415);
    return new Response(new Uint8Array(r.body), { headers: { "Content-Type": type, "Cache-Control": "public, max-age=86400, s-maxage=86400", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" } });
  } catch {
    return failed("That picture wouldn’t load", 422);
  }
}
