import { describe, expect, it } from "vitest";
import { afterCancel, economics, giftParam, mintTokens, newCode, receiveGift, redeem, release, reserve, send, statusOf, VAULT_DAYS, type Bankable, type VaultToken } from "../vault";

const NOW = Date.UTC(2026, 11, 22, 12);
const DAY = 86_400_000;
const biryani: Bankable = { dishId: "royal-chicken-biryani", name: "Royal Chicken Biryani", image: "", emoji: "", restaurantId: "royal-biryani-house", restaurant: "Royal Biryani House", city: "diu", value: 199, channel: "food", quantity: 1 };
const mint = (quantity = 1, existing: VaultToken[] = []) => mintTokens(existing, [{ ...biryani, quantity }], "SC-1", NOW);
const ok = (result: ReturnType<typeof reserve>) => {
  if (!result.ok) throw new Error(result.error);
  return result.tokens;
};

describe("minting", () => {
  it("makes one 14-day token per banked item", () => {
    const tokens = mint(2);
    expect(tokens).toHaveLength(2);
    expect(tokens[0]!.expiresAt - tokens[0]!.mintedAt).toBe(VAULT_DAYS * DAY);
    expect(new Set(tokens.map((token) => token.id)).size).toBe(2);
  });

  it("never reuses a code, even when the random source repeats", () => {
    const sequence = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
    let i = 0;
    const random = () => sequence[i++ % sequence.length]!;
    const first = newCode("SV", new Set(), random);
    i = 0;
    const second = newCode("SV", new Set([first]), random);
    expect(second).not.toBe(first);
    expect(second).toMatch(/^SV-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  });
});

describe("redeeming", () => {
  it("redeems a token once and refuses a second time with the first redemption ID", () => {
    const [token] = mint();
    const once = redeem([token!], token!.id, "counter", { now: NOW + DAY, redemptionId: "RD-1" });
    expect(once.ok).toBe(true);
    const tokens = ok(once);
    expect(tokens[0]!.state).toBe("redeemed");
    const twice = redeem(tokens, token!.id, "counter", { now: NOW + DAY, redemptionId: "RD-2" });
    expect(twice).toEqual({ ok: false, error: "Already redeemed (RD-1)" });
  });

  it("holds a token in the bag so it can't be added twice, and gives it back when removed", () => {
    const [token] = mint();
    const held = ok(reserve([token!], token!.id, NOW));
    expect(held[0]!.state).toBe("in-bag");
    expect(reserve(held, token!.id, NOW)).toEqual({ ok: false, error: "Already in your bag" });
    expect(send(held, token!.id, "Riya", NOW).ok).toBe(false);
    expect(release(held, token!.id)[0]!.state).toBe("banked");
  });

  it("only redeems in a bag a token that was put in the bag", () => {
    const [token] = mint();
    expect(redeem([token!], token!.id, "bag", { now: NOW, redemptionId: "RD-1" }).ok).toBe(false);
    const held = ok(reserve([token!], token!.id, NOW));
    const used = ok(redeem(held, token!.id, "bag", { now: NOW, redemptionId: "RD-1", addon: true, orderId: "SC-2" }));
    expect(used[0]!.redemption).toMatchObject({ id: "RD-1", how: "bag", addon: true, orderId: "SC-2" });
  });

  it("refuses an expired token", () => {
    const [token] = mint();
    const later = NOW + (VAULT_DAYS + 1) * DAY;
    expect(statusOf(token!, later)).toBe("expired");
    expect(redeem([token!], token!.id, "counter", { now: later, redemptionId: "RD-1" })).toEqual({ ok: false, error: "This token has expired" });
  });
});

describe("gifts", () => {
  it("sends a token once, and the friend can add it once", () => {
    const [token] = mint();
    const sent = ok(send([token!], token!.id, "Riya", NOW));
    expect(sent[0]!.state).toBe("sent");
    expect(redeem(sent, token!.id, "counter", { now: NOW, redemptionId: "RD-1" })).toEqual({ ok: false, error: "Already sent to Riya" });
    const param = giftParam(token!, "Aman");
    const friend = ok(receiveGift([], param, NOW + DAY));
    expect(friend[0]).toMatchObject({ id: token!.id, from: "Aman", state: "banked" });
    expect(receiveGift(friend, param, NOW + DAY)).toEqual({ ok: false, error: "This gift is already in your Vault" });
    expect(send(friend, token!.id, "Someone", NOW + DAY).ok).toBe(false);
  });

  it("rejects a broken or expired gift link", () => {
    const [token] = mint();
    expect(receiveGift([], "not-a-gift", NOW).ok).toBe(false);
    expect(receiveGift([], giftParam(token!, "Aman"), NOW + 30 * DAY)).toEqual({ ok: false, error: "This gift has expired" });
  });
});

describe("when a shop cancels", () => {
  it("cancels the tokens its order banked and gives back tokens it was redeeming", () => {
    const [banked] = mint();
    const [old] = mintTokens([], [{ ...biryani, quantity: 1 }], "SC-0", NOW - DAY);
    const redeemed = ok(redeem(ok(reserve([old!], old!.id, NOW)), old!.id, "bag", { now: NOW, redemptionId: "RD-9", orderId: "SC-1" }));
    const after = afterCancel([banked!, ...redeemed], "SC-1", "royal-biryani-house");
    expect(after[0]!.state).toBe("void");
    expect(after[1]!.state).toBe("banked");
    expect(after[1]!.redemption).toBeUndefined();
  });
});

describe("economics", () => {
  it("counts the full ticket, the add-on and the float", () => {
    const tokens = mint(2);
    const used = ok(redeem(ok(reserve(tokens, tokens[0]!.id, NOW)), tokens[0]!.id, "bag", { now: NOW, redemptionId: "RD-1", addon: true }));
    expect(economics(used, NOW)).toMatchObject({ fullTicket: 398, secondVisits: 1, upsell: 60, float: 199, withVault: 458, lostSoloCart: 398 });
  });
});
