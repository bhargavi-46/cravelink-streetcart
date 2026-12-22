/**
 * Swiggy MessOff: read a hostel mess menu, flag the meals a student won't eat,
 * apply the hostel's mess-off cutoff and rebate rules, and draft the request.
 * Pure functions only, so the rules can be tested without the UI.
 */
export type Meal = "Lunch" | "Dinner";
export type Policy = "per-meal" | "full-day" | "three-days";

export type MenuDay = { day: string; date: Date; lunch: string; dinner: string };
export type MessMenu = { days: MenuDay[]; cutoffHour: number; rate: number };
export type MealSlot = {
  key: string;
  dayIndex: number;
  day: string;
  date: Date;
  meal: Meal;
  dish: string;
  cutoff: Date;
};

export const SAMPLE_MENU_TEXT = `HOSTEL MESS MENU
MON Lunch: Rajma Chawal Dinner: Lauki Chana Dal
TUE Lunch: Kadhi Pakora Dinner: Paneer Butter Masala
WED Lunch: Aloo Gobi Dinner: Tinda Masala
THU Lunch: Chole Rice Dinner: Egg Curry
FRI Lunch: Mix Veg Dinner: Soya Chunk Curry
SAT Lunch: Veg Biryani Dinner: Karela Fry
SUN Lunch: Puri Bhaji Dinner: Special Thali
Mess-off cutoff: 8 PM the day before. Rebate Rs 75 per meal.`;

export const DEFAULT_DISLIKES = ["lauki", "tinda", "karela", "soya"];

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_WORD = "(mon|tue|wed|thu|fri|sat|sun)[a-z]*\\.?";

/** The Monday after `from`: a menu is snapped for the week ahead, so every cutoff is still open. */
export function nextMonday(from: Date): Date {
  const start = new Date(from);
  start.setHours(0, 0, 0, 0);
  const add = (8 - start.getDay()) % 7 || 7;
  start.setDate(start.getDate() + add);
  return start;
}

function tidy(dish: string): string {
  return dish
    .replace(/[|•;]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.,:-]+$/, "")
    .replace(/\b([a-z])/g, (letter) => letter.toUpperCase());
}

/** Reads days, cutoff hour and per-meal rebate from menu text (typed, or read off a photo). */
export function parseMenu(text: string, weekStart: Date): MessMenu | null {
  const flat = text.replace(/\s+/g, " ").toLowerCase();
  const row = new RegExp(
    `\\b${DAY_WORD}\\s*[:\\-]?\\s*lunch\\s*[:\\-]?\\s*(.+?)\\s*dinner\\s*[:\\-]?\\s*(.+?)(?=\\b${DAY_WORD}\\s*[:\\-]?\\s*lunch|\\bmess|\\bcut[\\s-]?off|$)`,
    "g",
  );
  const days: MenuDay[] = [];
  for (const hit of flat.matchAll(row)) {
    const index = DAY_NAMES.findIndex((name) => name.toLowerCase() === hit[1]);
    if (index < 0 || days.some((day) => day.day === DAY_NAMES[index])) continue;
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + index);
    days.push({ day: DAY_NAMES[index]!, date, lunch: tidy(hit[2]!), dinner: tidy(hit[3]!) });
  }
  if (days.length < 3) return null;
  days.sort((a, b) => a.date.getTime() - b.date.getTime());
  const cut = /cut[\s-]?off[^0-9]{0,24}(\d{1,2})\s*(am|pm)/.exec(flat);
  const cutoffHour = cut ? (Number(cut[1]) % 12) + (cut[2] === "pm" ? 12 : 0) : 20;
  const rate = /(?:rs\.?|₹|inr)\s?(\d{2,3})\s*(?:\/|per|a)\s*meal/.exec(flat);
  return { days, cutoffHour, rate: rate ? Number(rate[1]) : 75 };
}

/** Mess-off has to be marked by the cutoff hour on the day before the meal. */
export function cutoffFor(date: Date, cutoffHour: number): Date {
  const cutoff = new Date(date);
  cutoff.setDate(cutoff.getDate() - 1);
  cutoff.setHours(cutoffHour, 0, 0, 0);
  return cutoff;
}

export function mealSlots(menu: MessMenu): MealSlot[] {
  return menu.days.flatMap((day, dayIndex) =>
    (["Lunch", "Dinner"] as Meal[]).map((meal) => ({
      key: `${day.day}-${meal}`,
      dayIndex,
      day: day.day,
      date: day.date,
      meal,
      dish: meal === "Lunch" ? day.lunch : day.dinner,
      cutoff: cutoffFor(day.date, menu.cutoffHour),
    })),
  );
}

export function flagDisliked(menu: MessMenu, dislikes: string[] = DEFAULT_DISLIKES): string[] {
  return mealSlots(menu)
    .filter((slot) => dislikes.some((word) => slot.dish.toLowerCase().includes(word)))
    .map((slot) => slot.key);
}

/** Which skipped meals the hostel will actually pay back, under its rebate policy. */
export function computeRebate(menu: MessMenu, skipped: string[], policy: Policy, now: Date) {
  const slots = mealSlots(menu).filter((slot) => skipped.includes(slot.key));
  const open = slots.filter((slot) => slot.cutoff.getTime() > now.getTime());
  const missed = slots.filter((slot) => slot.cutoff.getTime() <= now.getTime());
  let claimable = open;
  let note = `Every meal skipped before the cutoff is paid back at ₹${menu.rate}.`;
  if (policy !== "per-meal") {
    const fullDays = [...new Set(open.map((slot) => slot.dayIndex))].filter(
      (dayIndex) => open.filter((slot) => slot.dayIndex === dayIndex).length === 2,
    );
    let days = fullDays;
    if (policy === "three-days") {
      const runs: number[][] = [];
      for (const dayIndex of fullDays) {
        const last = runs[runs.length - 1];
        if (last && last[last.length - 1] === dayIndex - 1) last.push(dayIndex);
        else runs.push([dayIndex]);
      }
      days = runs.filter((run) => run.length >= 3).flat();
      note = "This hostel pays back only 3 or more full days in a row.";
    } else {
      note = "This hostel pays back only full days, so skip both meals.";
    }
    claimable = open.filter((slot) => days.includes(slot.dayIndex));
  }
  const nextCutoff =
    open.map((slot) => slot.cutoff).sort((a, b) => a.getTime() - b.getTime())[0] ?? null;
  return { claimable, missed, amount: claimable.length * menu.rate, nextCutoff, note };
}

export function countdown(to: Date | null, now: Date): string {
  if (!to) return "—";
  const total = Math.max(0, Math.floor((to.getTime() - now.getTime()) / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return days > 0
    ? `${days}d ${pad(hours)}h ${pad(minutes)}m`
    : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function shortDate(date: Date): string {
  return date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

export function draftRequest(menu: MessMenu, claimable: MealSlot[], amount: number): string {
  if (claimable.length === 0) return "";
  const first = claimable[0]!.date;
  const last = claimable[claimable.length - 1]!.date;
  return [
    "To: The Mess Warden",
    `Subject: Mess-off for ${claimable.length} meal${claimable.length > 1 ? "s" : ""}, ${shortDate(first)} to ${shortDate(last)}`,
    "",
    "Respected Sir/Madam,",
    "I will not take the meals below and request a rebate under the hostel mess-off rule:",
    ...claimable.map((slot) => `• ${shortDate(slot.date)} · ${slot.meal} (${slot.dish})`),
    `Rebate due: ₹${amount} (${claimable.length} × ₹${menu.rate}).`,
    "",
    "Name: ________  Roll no: ________  Room: ________",
    "Thank you.",
  ].join("\n");
}
