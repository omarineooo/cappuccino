import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, IBM_Plex_Sans_Arabic, JetBrains_Mono } from "next/font/google";
import { Providers } from "@/components/Providers";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  // Three weights carry the whole design; the extra ones only cost a download.
  weight: ["400", "600", "700"],
  display: "swap",
});

const plexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-plex-ar",
  subsets: ["arabic"],
  weight: ["400", "600", "700"],
  display: "swap",
  // The Arabic face is only used after the language switch, so it must not hold up
  // the first paint of the English page.
  preload: false,
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Cappuccino — ICPC practice at your level",
    template: "%s · Cappuccino",
  },
  description:
    "Practice Codeforces problems matched to your level. Step-by-step ideas, instant judging and clear feedback on every wrong answer.",
  applicationName: "Cappuccino",
  icons: { icon: "/icon.svg" },
  openGraph: {
    title: "Cappuccino — ICPC practice at your level",
    description: "Codeforces problems matched to your level, explained and judged instantly.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#1e1714",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      dir="ltr"
      className={`${jakarta.variable} ${plexArabic.variable} ${jetbrains.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
