import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { KeypadPad } from "@/components/KeypadPad";
import { Providers } from "@/lib/store";
import "./globals.css";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
});

const sans = Outfit({
  subsets: ["latin"],
  variable: "--font-body",
});

export const metadata: Metadata = {
  title: "Bhavani — the house on the road",
  description:
    "Super admin and admin upload saree collections. Sales people show them and write the order for the customer in front of them. The floor watches where they are.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body>
        <Providers>
          <KeypadPad />
          {children}
        </Providers>
      </body>
    </html>
  );
}
