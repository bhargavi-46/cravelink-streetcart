/** Downloads one openly licensed photo per dish from Wikipedia/Commons, and records who took it. Run: node scripts/photos.mjs [--only=id,id] */
import fs from "node:fs";
import sharp from "sharp";
const UA = { "User-Agent": "cravelink-prototype/1.0" };
const { DISH_ROWS } = await import("../data/catalogue.ts");
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const overrides = fs.existsSync("scripts/photo-overrides.json") ? JSON.parse(fs.readFileSync("scripts/photo-overrides.json", "utf8")) : {};
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(",");
const rows = DISH_ROWS.trim().split("\n").map((r) => r.split("|")).map((r) => ({ id: slug(r[0]), name: r[0], page: r[7] })).filter((r) => !only || only.includes(r.id));
const api = async (host, params) => (await fetch(`https://${host}/w/api.php?${new URLSearchParams({ format: "json", formatversion: "2", redirects: "1", ...params })}`, { headers: UA })).json();
const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

const file = new Map();
const pages = [...new Set(rows.filter((r) => !overrides[r.id]).map((r) => r.page))];
for (const c of chunk(pages, 50)) {
  const j = await api("en.wikipedia.org", { action: "query", titles: c.join("|"), prop: "pageimages", piprop: "name", pilimit: "50" });
  const hop = new Map([...(j.query.normalized ?? []), ...(j.query.redirects ?? [])].map((r) => [r.from, r.to]));
  const by = new Map(j.query.pages.map((p) => [p.title, p.pageimage]));
  for (const t of c) { let k = t; while (hop.has(k)) k = hop.get(k); file.set(t, by.get(k)); }
}
const want = rows.map((r) => ({ ...r, file: (overrides[r.id] ?? file.get(r.page))?.replace(/_/g, " ") }));
const info = new Map();
for (const c of chunk([...new Set(want.map((w) => w.file).filter(Boolean))], 40)) {
  const j = await api("commons.wikimedia.org", { action: "query", titles: c.map((f) => `File:${f}`).join("|"), prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "960", iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl" });
  for (const p of j.query.pages) if (p.imageinfo) info.set(p.title.replace(/^File:/, ""), p.imageinfo[0]);
}
const strip = (h) => (h ?? "").replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim().slice(0, 80);
const credits = fs.existsSync("data/credits.json") ? JSON.parse(fs.readFileSync("data/credits.json", "utf8")) : {};
const missing = [];
const save = () => fs.writeFileSync("data/credits.json", JSON.stringify(Object.fromEntries(Object.entries(credits).sort()), null, 1));
const queue = [...want];
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let w; (w = queue.shift()); ) {
    const i = info.get(w.file);
    if (!only && credits[w.id] && fs.existsSync(`public/food/${w.id}.webp`)) continue;
    if (!i) { missing.push(`${w.id} (${w.file ?? "no image"})`); continue; }
    if (!only && fs.existsSync(`public/food/${w.id}.webp`)) { credits[w.id] = { by: strip(i.extmetadata?.Artist?.value) || "Unknown", licence: i.extmetadata?.LicenseShortName?.value ?? "", page: i.descriptionurl }; save(); continue; }
    let res;
    for (let n = 0; n < 5; n++) { res = await fetch(i.thumburl ?? i.url, { headers: UA }); if (res.status !== 429) break; await new Promise((r) => setTimeout(r, 2500 * (n + 1))); }
    if (!res.ok) { missing.push(`${w.id} (HTTP ${res.status})`); continue; }
    await sharp(Buffer.from(await res.arrayBuffer())).rotate().resize(720, 540, { fit: "cover", position: "attention" }).webp({ quality: 74 }).toFile(`public/food/${w.id}.webp`);
    credits[w.id] = { by: strip(i.extmetadata?.Artist?.value) || "Unknown", licence: i.extmetadata?.LicenseShortName?.value ?? "", page: i.descriptionurl };
    save();
  }
}));
save();
console.log(`${want.length - missing.length}/${want.length} photos`); if (missing.length) console.log("missing:", missing.join(", "));
