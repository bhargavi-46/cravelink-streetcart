/**
 * Mess Wallet: skipped hostel meals turn into money only after the hostel office approves them,
 * and each meal can be paid back once. Spending and refunds are entries in the same ledger.
 */
export interface SkipMeal {
  /** Unique per meal: the date and the meal, like 2026-12-28-Lunch. */
  key: string;
  label: string;
  amount: number;
}

export interface SkipRequest {
  id: string;
  meals: SkipMeal[];
  amount: number;
  status: "pending" | "approved";
  sentAt: number;
  decidedAt?: number;
}

export interface LedgerEntry {
  id: string;
  kind: "credit" | "debit" | "refund";
  amount: number;
  /** For credits, `meal:<key>`, so the same meal can never be paid twice. */
  ref: string;
  label: string;
  at: number;
}

export type Outcome<T> = ({ ok: true } & T) | { ok: false; error: string };

/** Meals already sent for approval or paid back: they can't be ticked off or sent again. */
export function lockedMeals(requests: SkipRequest[]): Map<string, SkipRequest["status"]> {
  const locked = new Map<string, SkipRequest["status"]>();
  for (const request of requests) for (const meal of request.meals) if (!locked.has(meal.key) || request.status === "approved") locked.set(meal.key, request.status);
  return locked;
}

/** Sends the meals not yet sent or paid as one request to the hostel office. */
export function sendForApproval(requests: SkipRequest[], meals: SkipMeal[], now: number, id: string): Outcome<{ requests: SkipRequest[]; request: SkipRequest }> {
  const locked = lockedMeals(requests);
  const fresh = meals.filter((meal, index) => !locked.has(meal.key) && meals.findIndex((other) => other.key === meal.key) === index);
  if (fresh.length === 0) return { ok: false, error: meals.length ? "These meals are already with the hostel office" : "Tick the meals you’ll skip first" };
  const request: SkipRequest = { id, meals: fresh, amount: fresh.reduce((sum, meal) => sum + meal.amount, 0), status: "pending", sentAt: now };
  return { ok: true, request, requests: [...requests, request] };
}

/** The hostel office approves a request: each meal not paid before becomes one credit. */
export function approve(requests: SkipRequest[], ledger: LedgerEntry[], id: string, now: number): Outcome<{ requests: SkipRequest[]; ledger: LedgerEntry[]; credited: number }> {
  const request = requests.find((item) => item.id === id);
  if (!request) return { ok: false, error: "No such request" };
  if (request.status === "approved") return { ok: false, error: "This request was already approved" };
  const paid = new Set(ledger.filter((entry) => entry.kind === "credit").map((entry) => entry.ref));
  const credits: LedgerEntry[] = request.meals
    .filter((meal) => !paid.has(`meal:${meal.key}`))
    .map((meal) => ({ id: `${id}:${meal.key}`, kind: "credit", amount: meal.amount, ref: `meal:${meal.key}`, label: `Skipped ${meal.label}`, at: now }));
  return {
    ok: true,
    credited: credits.reduce((sum, entry) => sum + entry.amount, 0),
    ledger: [...ledger, ...credits],
    requests: requests.map((item) => (item.id === id ? { ...item, status: "approved", decidedAt: now } : item)),
  };
}

/** Spendable money: approved credits and refunds, less what was spent. Pending requests count for nothing. */
export const balance = (ledger: LedgerEntry[]) => ledger.reduce((sum, entry) => sum + (entry.kind === "debit" ? -entry.amount : entry.amount), 0);
export const pendingAmount = (requests: SkipRequest[]) => requests.filter((request) => request.status === "pending").reduce((sum, request) => sum + request.amount, 0);

export function spend(ledger: LedgerEntry[], amount: number, ref: string, label: string, now: number): Outcome<{ ledger: LedgerEntry[] }> {
  if (amount <= 0) return { ok: true, ledger };
  if (amount > balance(ledger)) return { ok: false, error: "Not enough in your Mess Wallet" };
  return { ok: true, ledger: [...ledger, { id: `debit:${ref}`, kind: "debit", amount, ref, label, at: now }] };
}

export function refund(ledger: LedgerEntry[], amount: number, ref: string, label: string, now: number): LedgerEntry[] {
  if (amount <= 0 || ledger.some((entry) => entry.kind === "refund" && entry.ref === ref)) return ledger;
  return [...ledger, { id: `refund:${ref}`, kind: "refund", amount, ref, label, at: now }];
}
