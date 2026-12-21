import type { DishId } from "@/lib/types";

export interface Sample { id: "reel" | "short" | "photo" | "voice"; kind: "link" | "photo" | "voice"; label: string; source: string; text: string; url?: string; art: DishId }

/** Sample shares. The links are placeholders, not real posts. */
export const SAMPLES: Sample[] = [
  { id: "reel", kind: "link", label: "Tandoori momos and iced chocolate", source: "Instagram Reel", url: "https://www.instagram.com/reel/sample-momos/", text: "Spicy tandoori momos, then an iced chocolate to cool down", art: "momos" },
  { id: "photo", kind: "photo", label: "Paneer bhurji bowl", source: "WhatsApp photo", text: "Buttery paneer bhurji bowl", art: "bhurji" },
  { id: "short", kind: "link", label: "Kathi roll and cold coffee", source: "YouTube Short", url: "https://www.youtube.com/shorts/sample-roll", text: "Tangy paneer kathi roll with cold coffee", art: "roll" },
];

export const HINGLISH = "bhai spicy crispy momos aur thanda chocolate shake chahiye reel wala";
