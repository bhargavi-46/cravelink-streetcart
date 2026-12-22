import { describe, expect, it } from "vitest";
import { billFor, type BagLine } from "../checkout";
import { LANE_FEE, SHOP_FEE } from "../streetcart";

const line = (over: Partial<BagLine>): BagLine => ({ id: "x", name: "Dish", restaurantId: "a", restaurant: "A", laneX: 0, price: 100, quantity: 1, temp: "hot", prep: 10, kind: "food", image: "", emoji: "", ...over });

describe("billFor", () => {
  it("charges one shop's delivery fee for a one-shop bag", () => {
    const bill = billFor([line({ price: 199 })]);
    expect(bill).toMatchObject({ itemTotal: 199, itemsToPay: 199, fees: SHOP_FEE, feeSaving: 0, toPay: 199 + SHOP_FEE });
  });

  it("charges one StreetCart fee for three shops on one lane", () => {
    const bill = billFor([line({ id: "1", restaurantId: "a", laneX: 0 }), line({ id: "2", restaurantId: "b", laneX: 120 }), line({ id: "3", restaurantId: "c", laneX: 210, temp: "cold" })]);
    expect(bill.plan.streetCart).toBe(true);
    expect(bill).toMatchObject({ itemTotal: 300, fees: LANE_FEE, separateFees: 3 * SHOP_FEE, feeSaving: 3 * SHOP_FEE - LANE_FEE, toPay: 300 + LANE_FEE });
  });

  it("charges a far shop its own fee on top of the lane fee", () => {
    const bill = billFor([line({ id: "1", restaurantId: "a", laneX: 0 }), line({ id: "2", restaurantId: "b", laneX: 100 }), line({ id: "3", restaurantId: "c", laneX: 1400 })]);
    expect(bill.fees).toBe(LANE_FEE + SHOP_FEE);
  });

  it("shows a buy-one-get-one deal as full value less the free item, and banks the free one", () => {
    const bill = billFor([line({ price: 199, quantity: 2, offerId: "bogo", bank: true })]);
    expect(bill).toMatchObject({ itemTotal: 796, offerDiscount: 398, itemsToPay: 398, banked: 2, toPay: 398 + SHOP_FEE });
  });

  it("sends both items when the free one isn't banked", () => {
    const bill = billFor([line({ price: 199, offerId: "bogo", bank: false })]);
    expect(bill).toMatchObject({ banked: 0, count: 2, itemsToPay: 199 });
  });

  it("makes a Vault dish free and charges its add-on and the delivery fee", () => {
    const bill = billFor([line({ id: "v", kind: "vault", price: 0, value: 199, tokenId: "SV-1" }), line({ id: "d", kind: "addon", price: 60, temp: "cold" })]);
    expect(bill).toMatchObject({ itemTotal: 259, vaultDiscount: 199, itemsToPay: 60, fees: SHOP_FEE, toPay: 60 + SHOP_FEE });
  });

  it("uses the Mess Wallet only when asked, and never below zero", () => {
    expect(billFor([line({ price: 100 })], { wallet: 500 }).toPay).toBe(0);
    expect(billFor([line({ price: 100 })], { wallet: 500 }).walletUse).toBe(100 + SHOP_FEE);
    expect(billFor([line({ price: 100 })], { wallet: 30 }).toPay).toBe(100 + SHOP_FEE - 30);
    expect(billFor([line({ price: 100 })], { wallet: 500, useWallet: false }).walletUse).toBe(0);
  });

  it("sends Instamart kits without a rider fee", () => {
    const bill = billFor([line({ kind: "kit", restaurantId: "instamart", price: 149 })]);
    expect(bill).toMatchObject({ fees: 0, toPay: 149 });
  });

  it("is empty for an empty bag", () => {
    expect(billFor([])).toMatchObject({ itemTotal: 0, fees: 0, toPay: 0, count: 0 });
  });
});
