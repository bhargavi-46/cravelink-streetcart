/** Turns whatever someone drops, pastes or picks into a picture we can show, plus any words that came with it. */
export interface Picture { url: string; width: number; height: number }
export interface Dropped { file?: File; imageUrl?: string; text?: string; hint: string }

const words = (s: string) => { try { s = decodeURIComponent(s); } catch { /* keep as is */ } return s.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[-_.+%]+/g, " "); };

/** Reads a drop or paste. Dragging a photo out of a web page gives a file, a link or a scrap of HTML, depending on the site. */
export function readTransfer(t: DataTransfer): Dropped | null {
  const doc = t.getData("text/html") ? new DOMParser().parseFromString(t.getData("text/html"), "text/html") : null;
  const img = doc?.querySelector("img");
  const src = img?.getAttribute("src") ?? undefined;
  const hint = [img?.alt, img?.title, src && !src.startsWith("data:") ? words(src.split(/[?#]/)[0].split("/").pop() ?? "") : ""].filter(Boolean).join(" ");
  const file = [...t.files].find((f) => f.size > 0) ?? [...t.items].map((i) => (i.kind === "file" ? i.getAsFile() : null)).find((f) => !!f) ?? undefined;
  if (file) return { file, hint: `${hint} ${words(file.name)}` };
  if (src && /^(https?:|data:image)/.test(src)) return { imageUrl: src, hint };
  const link = (t.getData("text/uri-list") || "").split("\n").find((l) => l && !l.startsWith("#"))?.trim();
  const text = link || t.getData("text/plain").trim();
  if (/^data:image\//.test(text) || /^https?:\/\/\S+\.(jpe?g|png|webp|avif|gif|bmp|heic|svg)(\?\S*)?$/i.test(text)) return { imageUrl: text, hint: hint || (text.startsWith("data:") ? "" : words(text.split(/[?#]/)[0].split("/").pop() ?? "")) };
  return text ? { text, hint } : null;
}

export async function loadImageUrl(url: string): Promise<Blob> {
  const res = await fetch(url.startsWith("data:") ? url : `/api/image?url=${encodeURIComponent(url)}`);
  if (!res.ok) throw new Error("image");
  return res.blob();
}

const MAX = 1280;
function draw(src: CanvasImageSource, w: number, h: number): Promise<Picture> {
  const k = Math.min(1, MAX / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok({ url: URL.createObjectURL(b), width: c.width, height: c.height }) : no(new Error("encode"))), "image/jpeg", 0.9));
}

async function viaTag(blob: Blob): Promise<Picture> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return await draw(img, img.naturalWidth || 800, img.naturalHeight || 800);
  } finally { URL.revokeObjectURL(url); }
}

/** A saved Reel works too: we take a frame from the middle. */
async function viaVideo(blob: Blob): Promise<Picture> {
  const url = URL.createObjectURL(blob);
  try {
    const v = document.createElement("video");
    v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
    const on = (e: string) => new Promise<void>((ok, no) => { v.addEventListener(e, () => ok(), { once: true }); v.addEventListener("error", () => no(new Error("video")), { once: true }); setTimeout(() => no(new Error("slow")), 12_000); });
    await on("loadeddata");
    const seeked = on("seeked");
    v.currentTime = Number.isFinite(v.duration) ? v.duration * 0.45 : 0.1;
    await seeked;
    return await draw(v, v.videoWidth, v.videoHeight);
  } finally { URL.revokeObjectURL(url); }
}

const isHeic = async (b: Blob) => /hei[cf]/i.test(b.type) || /^ftyp(hei|hev|mif1|msf1)/.test(new TextDecoder("latin1").decode(await b.slice(4, 16).arrayBuffer()));

/** Opens JPG, PNG, WebP, AVIF, GIF, BMP, SVG, ICO, iPhone HEIC and video, going by what the file is and not by its name. */
export async function openPicture(blob: Blob): Promise<Picture> {
  if (blob.type.startsWith("video/")) return viaVideo(blob);
  try {
    const bmp = await createImageBitmap(blob);
    const pic = await draw(bmp, bmp.width, bmp.height);
    bmp.close();
    return pic;
  } catch { /* try the slower ways */ }
  if (await isHeic(blob)) {
    const { heicTo } = await import("heic-to");
    return viaTag(await heicTo({ blob, type: "image/jpeg", quality: 0.9 }));
  }
  try { return await viaTag(/^(image\/|$)/.test(blob.type) && blob.type ? blob : new Blob([blob], { type: "image/svg+xml" })); } catch { return viaVideo(blob); }
}
