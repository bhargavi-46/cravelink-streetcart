import type { Metadata, Viewport } from "next";
import { Anek_Devanagari, Urbanist } from "next/font/google";
import "./globals.css";

/** Urbanist matches the round, friendly sans of the team's reference screens. Anek Devanagari covers Hindi. */
const urbanist = Urbanist({ variable: "--font-urbanist", subsets: ["latin", "latin-ext"] });
const deva = Anek_Devanagari({ variable: "--font-anek-deva", subsets: ["devanagari"], axes: ["wdth"], preload: false });

export const metadata: Metadata = {
  title: "CraveLink: see it, find it nearby",
  description: "Paste a Reel, drop a photo or say a dish, and find it near any pincode in India. Student prototype, not a Swiggy product.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: dark)", color: "#130d0a" }, { color: "#fbf5ef" }] };
/** Sets the saved look before the first paint, so the page never flashes the wrong colours. */
const THEME = `try{var t=localStorage.getItem("cravelink.theme");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${urbanist.variable} ${deva.variable} antialiased`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME }} /></head>
      <body>{children}</body>
    </html>
  );
}
