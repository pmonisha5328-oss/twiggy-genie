import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Twiggy Genie — AI Food Ordering over MCP",
  description:
    "Order food in natural language with 8 MCP tools, code-level diet and allergen guardrails, confirmation-ID checkout, and live cart tracking.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-[#080b14] text-white selection:bg-amber-400 selection:text-black">
        {children}
      </body>
    </html>
  );
}