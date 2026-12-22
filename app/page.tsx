import type { Metadata } from "next";
import { CraveApp } from "@/components/lovable/crave-app";
import "./lovable.css";
import "./lovable-extra.css";

export const metadata: Metadata = {
  title: "CraveLink × StreetCart | Swiggy Food for Thought 2.0",
  description:
    "Turn food Reels, photos and Hinglish cravings into nearby orders, hostel kits, Dineout tables, one shared StreetCart, and mess rebates you can spend. Student prototype, not a Swiggy product.",
};

export default function Page() {
  return <CraveApp />;
}
