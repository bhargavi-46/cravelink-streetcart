import type { Offer } from "./catalog";
import { isDineoutLive, type LocationPin } from "./cravelink-rules";

export type Check = { ok: true } | { ok: false; reason: string };

const DAY = 86_400_000;

/** The last moment the deal can be used: 11:59:59 PM, `offer.days` days after `now`. */
export function offerEnds(offer: Pick<Offer, "days">, now: number): number {
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  return end.getTime() + offer.days * DAY;
}

/** "Ends tonight", "Ends tomorrow", "Valid 5 more days". */
export function offerWindow(offer: Pick<Offer, "days">): string {
  return offer.days === 0 ? "Ends tonight" : offer.days === 1 ? "Ends tomorrow" : `Valid ${offer.days} more days`;
}

/**
 * Whether a student may take this deal now: before it ends, from a shop that is open,
 * within the per-order limit, and for Dineout only where table booking is live.
 */
export function checkOffer(
  offer: Offer,
  { now, startedAt, quantity, shopClosed, pin }: { now: number; startedAt?: number; quantity: number; shopClosed?: string; pin: LocationPin },
): Check {
  if (now > offerEnds(offer, startedAt ?? now)) return { ok: false, reason: "This deal has ended" };
  if (shopClosed) return { ok: false, reason: shopClosed };
  if (offer.channel === "dineout" && !isDineoutLive(pin)) return { ok: false, reason: `Dineout deals aren’t live in ${pin} yet` };
  if (quantity < 1) return { ok: false, reason: "Add at least one" };
  if (quantity > offer.maxPerOrder) return { ok: false, reason: `Up to ${offer.maxPerOrder} per order` };
  return { ok: true };
}
