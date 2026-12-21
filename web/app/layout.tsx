import type { Metadata } from "next";
import { Overpass } from "next/font/google";
import "./globals.css";

const overpass = Overpass({ subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "Nothing to Declare",
  description: "Can you stop a prompt injection before the AI agent obeys it?",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={overpass.className}>{children}</body>
    </html>
  );
}
