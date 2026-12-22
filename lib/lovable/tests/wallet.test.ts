import { describe, expect, it } from "vitest";
import { approve, balance, lockedMeals, pendingAmount, refund, sendForApproval, spend, type LedgerEntry, type SkipMeal } from "../wallet";

const meal = (key: string, amount = 75): SkipMeal => ({ key, label: key, amount });
const NOW = 1_000;

describe("mess skips", () => {
  it("adds nothing to the wallet until the hostel approves", () => {
    const sent = sendForApproval([], [meal("mon-lunch"), meal("mon-dinner")], NOW, "MR-1");
    if (!sent.ok) throw new Error(sent.error);
    expect(pendingAmount(sent.requests)).toBe(150);
    expect(balance([])).toBe(0);
    const approved = approve(sent.requests, [], "MR-1", NOW + 1);
    if (!approved.ok) throw new Error(approved.error);
    expect(balance(approved.ledger)).toBe(150);
    expect(pendingAmount(approved.requests)).toBe(0);
  });

  it("never sends or pays the same meal twice", () => {
    const first = sendForApproval([], [meal("mon-lunch")], NOW, "MR-1");
    if (!first.ok) throw new Error(first.error);
    expect(lockedMeals(first.requests).get("mon-lunch")).toBe("pending");
    expect(sendForApproval(first.requests, [meal("mon-lunch")], NOW, "MR-2")).toEqual({ ok: false, error: "These meals are already with the hostel office" });
    const again = sendForApproval(first.requests, [meal("mon-lunch"), meal("tue-lunch")], NOW, "MR-2");
    if (!again.ok) throw new Error(again.error);
    expect(again.request.meals.map((item) => item.key)).toEqual(["tue-lunch"]);
  });

  it("refuses to approve a request twice", () => {
    const sent = sendForApproval([], [meal("mon-lunch")], NOW, "MR-1");
    if (!sent.ok) throw new Error(sent.error);
    const once = approve(sent.requests, [], "MR-1", NOW);
    if (!once.ok) throw new Error(once.error);
    expect(approve(once.requests, once.ledger, "MR-1", NOW)).toEqual({ ok: false, error: "This request was already approved" });
  });

  it("skips a meal that was already paid, even inside a new request", () => {
    const ledger: LedgerEntry[] = [{ id: "c", kind: "credit", amount: 75, ref: "meal:mon-lunch", label: "", at: 0 }];
    const requests = [{ id: "MR-9", meals: [meal("mon-lunch"), meal("tue-lunch")], amount: 150, status: "pending" as const, sentAt: 0 }];
    const approved = approve(requests, ledger, "MR-9", NOW);
    if (!approved.ok) throw new Error(approved.error);
    expect(approved.credited).toBe(75);
    expect(balance(approved.ledger)).toBe(150);
  });
});

describe("spending", () => {
  const ledger: LedgerEntry[] = [{ id: "c", kind: "credit", amount: 300, ref: "meal:a", label: "", at: 0 }];

  it("spends only what has been approved", () => {
    expect(spend(ledger, 400, "SC-1", "Order", NOW)).toEqual({ ok: false, error: "Not enough in your Mess Wallet" });
    const spent = spend(ledger, 120, "SC-1", "Order", NOW);
    if (!spent.ok) throw new Error(spent.error);
    expect(balance(spent.ledger)).toBe(180);
  });

  it("refunds once per reference", () => {
    const once = refund(ledger, 50, "SC-1:shop", "Refund", NOW);
    expect(balance(refund(once, 50, "SC-1:shop", "Refund", NOW))).toBe(350);
  });
});
