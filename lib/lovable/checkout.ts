import { planCart, type CartPlan, type PlanLine } from "./streetcart";

/** One line in the bag. Prices are per item; `quantity` is how many the student pays for. */
export interface BagLine extends PlanLine {
  kind: "food" | "kit" | "vault" | "addon";
  image: string;
  emoji: string;
  dishId?: string;
  /** A buy-one-get-one deal: each paid item brings a free one. */
  offerId?: string;
  /** Bank the free item in the Vault instead of sending it now. */
  bank?: boolean;
  /** For a Vault line: the token it uses, and the dish's menu price (the line itself costs nothing). */
  tokenId?: string;
  value?: number;
}

export interface Bill {
  /** Menu value of everything in the bag, free items included. */
  itemTotal: number;
  /** The free half of buy-one-get-one deals. */
  offerDiscount: number;
  /** Dishes paid for earlier and taken from the Vault. */
  vaultDiscount: number;
  /** What the items cost after deals: itemTotal − offerDiscount − vaultDiscount. */
  itemsToPay: number;
  /** One fee per shop, as if each shop were a separate order. */
  separateFees: number;
  fees: number;
  feeSaving: number;
  walletUse: number;
  toPay: number;
  /** Free items that go to the Vault rather than out with the rider. */
  banked: number;
  /** Everything the student saves: deals, Vault and the shared rider. */
  savings: number;
  plan: CartPlan;
  count: number;
}

/** Everything a rider carries: dishes, Vault dishes and add-ons. Instamart kits travel separately and free. */
const riderLines = (lines: BagLine[]) => lines.filter((line) => line.kind !== "kit");

export function billFor(lines: BagLine[], { wallet = 0, useWallet = true }: { wallet?: number; useWallet?: boolean } = {}): Bill {
  const plan = planCart(riderLines(lines), 0);
  let itemTotal = 0;
  let offerDiscount = 0;
  let vaultDiscount = 0;
  let banked = 0;
  for (const line of lines) {
    const paid = line.price * line.quantity;
    if (line.kind === "vault") {
      const value = (line.value ?? 0) * line.quantity;
      itemTotal += value;
      vaultDiscount += value;
    } else if (line.offerId) {
      itemTotal += paid * 2;
      offerDiscount += paid;
      if (line.bank) banked += line.quantity;
    } else {
      itemTotal += paid;
    }
  }
  const itemsToPay = itemTotal - offerDiscount - vaultDiscount;
  const walletUse = useWallet ? Math.max(0, Math.min(wallet, itemsToPay + plan.fees)) : 0;
  const toPay = itemsToPay + plan.fees - walletUse;
  return {
    itemTotal,
    offerDiscount,
    vaultDiscount,
    itemsToPay,
    separateFees: plan.separateFees,
    fees: plan.fees,
    feeSaving: plan.savings,
    walletUse,
    toPay,
    banked,
    savings: offerDiscount + vaultDiscount + plan.savings,
    plan,
    count: lines.reduce((sum, line) => sum + line.quantity * (line.offerId && !line.bank ? 2 : 1), 0),
  };
}
