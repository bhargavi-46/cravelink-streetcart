import type { NextRequest } from "next/server";

/** The password switch for the hosted sites: false lets anyone with the link in, true asks for SITE_PASSWORD. */
const LOCKED: boolean = false;

/**
 * While LOCKED, asks for SITE_PASSWORD on every request. The competition rules forbid sharing this publicly
 * without Swiggy's approval, so set LOCKED to true before submitting.
 * On Vercel or Render the site stays closed until the password is set. On your own computer it is open.
 */
export function proxy(request: NextRequest) {
  if (!LOCKED) return;
  const password = process.env.SITE_PASSWORD;
  if (!password) {
    if (!process.env.VERCEL && !process.env.RENDER) return;
    return new Response("This site is closed. Set SITE_PASSWORD in the host's settings, then redeploy.", { status: 503 });
  }

  const [scheme, encoded] = (request.headers.get("authorization") ?? "").split(" ");
  if (scheme === "Basic" && encoded) {
    try {
      const given = Buffer.from(encoded, "base64").toString("utf8");
      if (given.slice(given.indexOf(":") + 1) === password) return;
    } catch { /* Falls through to the prompt */ }
  }
  return new Response("Enter the password you were given.", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="CraveLink x StreetCart", charset="UTF-8"' } });
}
