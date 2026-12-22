import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import credits from "@/data/credits.json";
import { DISHES } from "@/data/dishes";

export const metadata: Metadata = { title: "Photo credits" };

export default function Credits() {
  const all = credits as Record<string, { by: string; licence: string; page: string }>;
  return (
    <main className="page py-12">
      <Link href="/classic" className="font-semibold underline underline-offset-4">Back to CraveLink</Link>
      <h1 className="mt-6 text-[clamp(38px,6vw,64px)]">Photo credits</h1>
      <p className="mt-3 max-w-[60ch] text-[19px] text-soot">Every dish photo is from Wikimedia Commons, cropped to fit. Dishes outside this list show a freely licensed photo straight from <a href="https://en.wikipedia.org" className="underline underline-offset-4">Wikipedia</a>. Thank you to the people who took them.</p>
      <ul className="mt-8 grid gap-x-10 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
        {DISHES.filter((d) => all[d.id]).map((d) => (
          <li key={d.id} className="flex items-center gap-3">
            <Image src={d.photo!} alt="" width={64} height={48} className="h-12 w-16 flex-none rounded-lg object-cover" />
            <p className="min-w-0 text-[15px] leading-snug"><a href={all[d.id].page} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-4">{d.name}</a><span className="block truncate text-soot">{all[d.id].by}, {all[d.id].licence}</span></p>
          </li>
        ))}
      </ul>
    </main>
  );
}
