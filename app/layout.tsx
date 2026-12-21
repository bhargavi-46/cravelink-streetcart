import type { Metadata, Viewport } from "next";
import { Instrument_Sans, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin", "latin-ext"] });
const instrument = Instrument_Sans({ variable: "--font-instrument", subsets: ["latin", "latin-ext"] });
const mono = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin", "latin-ext"], adjustFontFallback: false });

export const metadata: Metadata = {
  title: "Swiggy Campus: CraveLink × StreetCart",
  description: "Student prototype for Food for Thought Challenge 2.0. Sandbox data, not a Swiggy product.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#FAF8F4" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${jakarta.variable} ${instrument.variable} ${mono.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
