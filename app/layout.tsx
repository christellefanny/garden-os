import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./seasonal-appearance.css";
import TrafficAnalytics from "./traffic-analytics";
import Link from "next/link";
import AskSage from "@/components/AskSage";
import SeasonProvider from "@/components/seasonal/SeasonProvider";
import { getSeason } from "@/lib/seasons";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Garden Atelier",
  description: "Plan · Grow · Harvest · Enjoy. Your garden, beautifully cultivated.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: `(function(){var m=new Date().getMonth();var s=m>=2&&m<=4?'spring':m>=5&&m<=7?'summer':m>=8&&m<=10?'fall':'winter';try{var t=localStorage.getItem('garden-os-season');if(['spring','summer','fall','winter'].includes(t))s=t;}catch(e){}document.documentElement.dataset.season=s;})()` }} />
      </head>
      <body className="min-h-full flex flex-col">
        <SeasonProvider initialSeason={getSeason(new Date())}>
          {children}
          {process.env.GARDEN_CONTACT_ENABLED === "true" && (
            <footer className="mx-auto w-full max-w-5xl px-5 pt-5 pb-24 text-sm">
              <Link className="font-semibold underline underline-offset-4 text-[var(--atelier-deep)]" href="/contact">Contact Us</Link>
            </footer>
          )}
          {process.env.GARDEN_SAGE_ENABLED === "true" && <AskSage />}
        </SeasonProvider>
        <TrafficAnalytics />
      </body>
    </html>
  );
}
