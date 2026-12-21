import type { Metadata, Viewport } from "next";
import { Anek_Devanagari, Anek_Latin } from "next/font/google";
import "./globals.css";

/** Anek is drawn in India by Ek Type, so English, Hindi and the rupee sign share one design. */
const anek = Anek_Latin({ variable: "--font-anek", subsets: ["latin", "latin-ext"], axes: ["wdth"] });
const deva = Anek_Devanagari({ variable: "--font-anek-deva", subsets: ["devanagari"], axes: ["wdth"], preload: false });

export const metadata: Metadata = {
  title: "CraveLink: see it, find it nearby",
  description: "Paste a Reel, drop a photo or say a dish, and find it near any pincode in India. Student prototype, not a Swiggy product.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#FF5A0A" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${anek.variable} ${deva.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
