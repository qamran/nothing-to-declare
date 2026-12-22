import { Courier_Prime, Overpass } from "next/font/google";
import { about, SITE } from "@/lib/about";
import "./globals.css";

const overpass = Overpass({ subsets: ["latin"], display: "swap" });
const courier = Courier_Prime({
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-courier",
});

export const metadata = {
  metadataBase: new URL(SITE),
  ...about(null, "Can you stop a prompt injection before the AI agent obeys it?"),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={courier.variable}>
      <body className={overpass.className}>{children}</body>
    </html>
  );
}
