import { askJson, cached, failed, fetchPublic } from "@/lib/server/net";

export interface LinkInfo { site: string; title: string; text: string; author?: string; image?: string; url: string }

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s: string) => s.replace(/&(#x?[\da-f]+|\w+);/gi, (m, e: string) => {
  if (e[0] !== "#") return ENTITIES[e.toLowerCase()] ?? m;
  const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
});

function meta(html: string, ...names: string[]) {
  for (const tag of html.match(/<meta\s[^>]*>/gi) ?? []) {
    const key = tag.match(/(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();
    if (key && names.includes(key)) {
      const v = tag.match(/content\s*=\s*"([^"]*)"/i)?.[1] ?? tag.match(/content\s*=\s*'([^']*)'/i)?.[1];
      if (v) return decode(v).trim();
    }
  }
  return "";
}

const HTML = { maxBytes: 1_500_000, accept: "text/html,application/xhtml+xml", partial: true };
interface OEmbed { title?: string; author_name?: string; thumbnail_url?: string }

async function youtube(u: URL): Promise<LinkInfo | null> {
  const id = u.hostname.endsWith("youtu.be") ? u.pathname.slice(1, 12) : u.searchParams.get("v") ?? u.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{11})/)?.[1];
  if (!id || !/^[\w-]{11}$/.test(id)) return null;
  const url = `https://www.youtube.com/watch?v=${id}`;
  const [o, page] = await Promise.all([
    askJson<OEmbed>(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`),
    fetchPublic(url, HTML).then((r) => r.body.toString("utf8")).catch(() => ""),
  ]);
  // The description and tags often name the dish when the title is only "wait for it".
  const raw = page.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/)?.[1];
  let about = "";
  try { about = raw ? (JSON.parse(`"${raw}"`) as string) : ""; } catch { /* the title is enough */ }
  return { site: u.pathname.includes("/shorts/") ? "YouTube Short" : "YouTube", title: o.title ?? "", text: `${about.slice(0, 600)} ${meta(page, "keywords")}`.trim(), author: o.author_name, image: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, url: u.href };
}

/** Instagram's own embed page carries the caption for public posts that allow embedding. */
async function instagram(u: URL): Promise<LinkInfo | null> {
  const id = u.pathname.match(/\/(?:reels?|p|tv)\/([\w-]+)/)?.[1];
  if (!id) return null;
  const html = (await fetchPublic(`https://www.instagram.com/p/${id}/embed/captioned/`, HTML)).body.toString("utf8");
  const block = html.match(/<div class="Caption"[^>]*>([\s\S]*?)<div class="CaptionComments"/)?.[1] ?? html.match(/<div class="Caption"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "";
  const author = decode(block.match(/class="CaptionUsername"[^>]*>([^<]+)</)?.[1] ?? "");
  const caption = decode(block.replace(/<a class="CaptionUsername"[\s\S]*?<\/a>/, "").replace(/<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
  const image = html.match(/class="EmbeddedMediaImage"[^>]*\ssrc="([^"]+)"/)?.[1];
  if (!caption && !image) return null;
  return { site: "Instagram", title: caption.slice(0, 160), text: caption.slice(0, 1500), author: author || undefined, image: image ? decode(image) : undefined, url: u.href };
}

const SITES: [RegExp, string][] = [[/instagram\.com$/, "Instagram"], [/(facebook\.com|fb\.watch)$/, "Facebook"], [/tiktok\.com$/, "TikTok"], [/(^|\.)(x|twitter)\.com$/, "X"], [/(pinterest\.\w+|pin\.it)$/, "Pinterest"], [/swiggy\.com$/, "Swiggy"], [/zomato\.com$/, "Zomato"], [/(youtube\.com|youtu\.be)$/, "YouTube"]];

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("url") ?? "";
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { return failed("That doesn’t look like a link", 400); }
  const site = SITES.find(([re]) => re.test(u.hostname))?.[1] ?? u.hostname.replace(/^www\./, "");

  try {
    const special = site === "YouTube" ? await youtube(u) : site === "Instagram" ? await instagram(u).catch(() => null) : null;
    if (special) return cached(special, 86_400);
    const page = await fetchPublic(u.href, HTML);
    if (/^image\//.test(page.type)) return cached({ site, title: "", text: decodeURIComponent(u.pathname.split("/").pop() ?? "").replace(/[-_.]+/g, " "), image: u.href, url: u.href } satisfies LinkInfo, 86_400);
    const html = page.body.toString("utf8");
    const title = meta(html, "og:title", "twitter:title") || decode(html.match(/<title[^>]*>([^<]*)</i)?.[1] ?? "").trim();
    const text = meta(html, "og:description", "twitter:description", "description");
    const image = meta(html, "og:image", "og:image:secure_url", "twitter:image");
    // A login wall answers with only the site's own name.
    if (!title || new RegExp(`^(log ?in|sign ?up|${site})\\b[^a-z]*$|log ?in .{0,12}${site}`, "i").test(title)) return failed(`${site} won’t show this post to other apps`, 422);
    return cached({ site, title: title.slice(0, 300), text: text.slice(0, 1500), image: image ? new URL(image, page.url).href : undefined, url: u.href } satisfies LinkInfo, 86_400);
  } catch {
    return failed(`${site} didn’t open that link for us`, 422);
  }
}
