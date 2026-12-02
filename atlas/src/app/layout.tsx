import type { Metadata } from "next";
import { JetBrains_Mono, Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["normal", "italic"],
  variable: "--font-serif",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
});

const RAW_SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://ragingbaby23.github.io/mind-the-terroir/";
const SITE_BASE_URL = RAW_SITE_URL.endsWith("/") ? RAW_SITE_URL : `${RAW_SITE_URL}/`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_BASE_URL),
  title: "Mind the Terroir — Global Coffee Process & Terroir 3D Atlas",
  description:
    "Interactive 3D coffee fermentation & global terroir atlas built on 10 years of fermentation research.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${newsreader.variable} ${jakarta.variable} ${jetbrains.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
