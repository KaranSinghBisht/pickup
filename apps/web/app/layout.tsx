import type { Metadata, Viewport } from "next";
import { Anek_Devanagari } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

/** One family for Latin and Devanagari, so Hindi and English sit together. */
const anek = Anek_Devanagari({
  subsets: ["latin", "devanagari"],
  axes: ["wdth"],
  variable: "--font-anek",
  display: "swap",
});

const origin = process.env.WEB_ORIGIN;

export const metadata: Metadata = {
  // Link previews need whole addresses. Without this, Next uses the one Vercel gives it.
  ...(origin ? { metadataBase: new URL(origin) } : {}),
  twitter: { card: "summary_large_image" },
  title: { default: "Pickup: an AI receptionist for small businesses", template: "%s | Pickup" },
  description:
    "Describe your business and get a receptionist that answers in your caller's language and leaves you a message in yours.",
};

export const viewport: Viewport = { themeColor: "#2b2a8f" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={anek.variable}>
      <body>{children}</body>
    </html>
  );
}
