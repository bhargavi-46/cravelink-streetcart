import type { Metadata, Viewport } from "next";
import { Anek_Devanagari, Anek_Latin, Urbanist } from "next/font/google";

/** Urbanist matches the round, friendly sans of the team's reference screens. Anek Devanagari covers Hindi. */
const urbanist = Urbanist({ variable: "--font-urbanist", subsets: ["latin", "latin-ext"] });
/** Anek is drawn in India by Ek Type: its narrow widths set the main page's headlines, and English, Hindi and ₹ share one design. */
const anek = Anek_Latin({ variable: "--font-anek", subsets: ["latin", "latin-ext"], axes: ["wdth"] });
const deva = Anek_Devanagari({ variable: "--font-anek-deva", subsets: ["devanagari"], axes: ["wdth"], preload: false });

export const metadata: Metadata = {
  title: "CraveLink: see it, find it nearby",
  description: "Paste a Reel, drop a photo or say a dish, and find it near any pincode in India. Student prototype, not a Swiggy product.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: dark)", color: "#0f0b09" }, { color: "#ffffff" }] };
/** Sets the saved look before the first paint, so the page never flashes the wrong colours. */
const THEME = `try{var t=localStorage.getItem("cravelink.theme");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${urbanist.variable} ${anek.variable} ${deva.variable} antialiased`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME }} /></head>
      <body>{children}</body>
    </html>
  );
}
