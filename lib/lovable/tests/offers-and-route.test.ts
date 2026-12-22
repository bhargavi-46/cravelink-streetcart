import { describe, expect, it } from "vitest";
import { OFFERS, dishesIn } from "../catalog";
import { findDishes } from "../match";
import { checkOffer, offerEnds } from "../offers";
import { cancelStop, delayStop, planCart, route, startTracking, type PlanLine } from "../streetcart";

const offer = OFFERS.find((item) => item.id === "bogo-diu-biryani")!;
const dineout = OFFERS.find((item) => item.channel === "dineout")!;
const NOW = new Date(2026, 11, 22, 12).getTime();

describe("offers", () => {
  it("accepts a deal within its limit at an open shop", () => {
    expect(checkOffer(offer, { now: NOW, quantity: 2, pin: "362520" })).toEqual({ ok: true });
  });
  it("refuses past the per-order limit, at a closed shop, and after it ends", () => {
    expect(checkOffer(offer, { now: NOW, quantity: 3, pin: "362520" })).toEqual({ ok: false, reason: "Up to 2 per order" });
    expect(checkOffer(offer, { now: NOW, quantity: 1, pin: "362520", shopClosed: "Closed today" })).toEqual({ ok: false, reason: "Closed today" });
    expect(checkOffer(offer, { now: offerEnds(offer, NOW) + 1, startedAt: NOW, quantity: 1, pin: "362520" })).toEqual({ ok: false, reason: "This deal has ended" });
  });
  it("only sells Dineout deals where Dineout is live", () => {
    expect(checkOffer(dineout, { now: NOW, quantity: 1, pin: "362520" }).ok).toBe(false);
    expect(checkOffer(dineout, { now: NOW, quantity: 1, pin: "500007" }).ok).toBe(true);
  });
});

const line = (restaurantId: string, laneX: number, temp: PlanLine["temp"], prep: number, price = 100): PlanLine => ({ id: restaurantId, name: restaurantId, restaurantId, restaurant: restaurantId, laneX, price, quantity: 1, temp, prep });
const order = () => {
  const plan = planCart([line("biryani", 0, "hot", 14, 199), line("momos", 90, "snack", 12, 129), line("shake", 210, "cold", 3, 99)]);
  return startTracking("SC-1", plan, { upi: 300, wallet: 163 }, 0);
};

describe("one rider's route", () => {
  it("collects cold food last", () => {
    expect(route(order()).stops.map((stop) => stop.id)).toEqual(["momos", "biryani", "shake"]);
  });
  it("collects the others first when a kitchen runs late", () => {
    const late = delayStop(order(), "biryani", 10);
    expect(route(late).stops.map((stop) => stop.id)).toEqual(["momos", "biryani", "shake"]);
    expect(route(late).eta).toBeGreaterThan(route(order()).eta);
    const lateMomos = delayStop(order(), "momos", 10);
    expect(route(lateMomos).stops[0]!.id).toBe("biryani");
    expect(lateMomos.notes).toHaveLength(1);
  });
  it("splits a cancelled shop's refund between UPI and the Mess Wallet as the order was paid, and keeps the fee", () => {
    // Paid ₹300 by UPI and ₹163 from the wallet: about 65% UPI, 35% wallet.
    const first = cancelStop(order(), "biryani");
    expect(first.refund).toEqual({ upi: 129, wallet: 70 });
    expect(route(first.order).stops.map((stop) => stop.id)).toEqual(["momos", "shake"]);
    const second = cancelStop(first.order, "momos");
    expect(second.refund).toEqual({ upi: 84, wallet: 45 });
    const third = cancelStop(second.order, "shake");
    expect(third.refund.upi + third.refund.wallet).toBe(99 + 36);
    expect(third.order.refunded).toEqual({ upi: 300, wallet: 163 });
    expect(cancelStop(third.order, "shake").refund).toEqual({ upi: 0, wallet: 0 });
  });

  it("refunds everything to UPI when no wallet money was used", () => {
    const plan = planCart([line("biryani", 0, "hot", 14, 199), line("shake", 210, "cold", 3, 99)]);
    const paidByUpi = startTracking("SC-2", plan, { upi: 334, wallet: 0 }, 0);
    expect(cancelStop(paidByUpi, "shake").refund).toEqual({ upi: 99, wallet: 0 });
  });
});

describe("craving matcher", () => {
  it("finds every dish in a typed list, typos included", () => {
    const found = findDishes("spicy chicken biriyani, hakka noodels and a cold coffee", "bengaluru", "560034");
    expect(found.picks.map((dish) => dish.name)).toEqual(["Chicken Dum Biryani", "Hakka Noodles", "Cold Coffee"]);
  });
  it("finds pizza by name", () => {
    expect(findDishes("pizza", "diu", "362520").picks[0]?.name).toBe("Margherita Pizza");
  });
  it("only matches dishes from the place asked about", () => {
    expect(findDishes("biryani", "hyderabad", "500007").picks.every((dish) => dishesIn("hyderabad").includes(dish))).toBe(true);
  });
});

describe("closed shops", () => {
  it("offers an open shop's dish in place of a closed shop's", async () => {
    const { alternativeFor, dishById } = await import("../catalog");
    const momos = dishById("tibet-chilli-momos")!;
    const alt = alternativeFor(momos, (id) => id !== "tibet-momo-corner");
    expect(alt).not.toBeNull();
    expect(alt!.restaurantId).not.toBe("tibet-momo-corner");
    expect(alt!.veg).toBe(true);
    expect(alt!.temp).toBe("snack");
    expect(alt!.category).not.toBe("Shakes & Desserts");
  });
});
