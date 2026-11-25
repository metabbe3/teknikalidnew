import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Geist_Mono, Newsreader } from "next/font/google";
import "./globals.css";
import { SITE_URL } from "@/lib/constants";
import "@/lib/events-init";
import { EngagementInstrument } from "@/components/engagement-instrument";
import { QueryProvider } from "@/components/providers/query-provider";
import { AuthProvider } from "@/components/providers/auth-provider";
import { ConditionalSocketProvider as SocketProvider } from "@/components/providers/socket-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { SiteAnnouncementBanner } from "@/components/layout/site-announcement-banner";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

// Editorial serif — used for the /berita masthead + section headlines (trustworthy journalism feel)
const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0ea5e9",
};

export const metadata: Metadata = {
  title: { default: "Analisa Teknikal Saham IDX & Chart Real-Time — TeknikalID", template: "%s | TeknikalID" },
  description:
    "Platform analisa teknikal untuk trader Indonesia — saham IDX dan aset lainnya. Chart real-time, indikator RSI, MACD, Bollinger Bands, SMA/EMA, screener gratis, dan komunitas trader Indonesia. Analisa 956+ saham IDX.",
  keywords: [
    "analisa teknikal",
    "analisa saham",
    "chart saham",
    "grafik saham",
    "indikator saham",
    "RSI saham",
    "MACD saham",
    "screener saham",
    "LQ45",
    "saham BEI",
    "harga saham",
    "trading saham",
    "candlestick saham",
    "support resistance",
    "TeknikalID",
  ],
  authors: [{ name: "TeknikalID" }],
  metadataBase: new URL(SITE_URL),
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION,
    // IndexNow/Bing (PRD idea-2026-11-07-2): klaim akun Bing Webmaster =
    // langkah owner. Default kosong = 0 render meta.
    other: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
      ? { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION }
      : undefined,
  },
  alternates: {
    // seo-adv3 (purist audit 3 Nov): TANPA canonical default di layout — semua
    // halaman punya metadata sendiri; yang tidak (mis. 404/error) TIDAK boleh
    // mewarisi canonical "/" (CKRA.JK 404 live sempat men-tandai homepage).
    languages: { id: SITE_URL },
    types: { "application/rss+xml": `${SITE_URL}/feed.xml` },
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: SITE_URL,
    siteName: "TeknikalID",
    title: "TeknikalID — Analisa Teknikal Saham IDX",
    description: "Platform analisa teknikal untuk trader Indonesia — chart real-time saham IDX. Chart real-time, indikator RSI/MACD, dan screener untuk 956+ saham IDX.",
    images: [{ url: `${SITE_URL}/api/og?title=TeknikalID&type=berita`, width: 1200, height: 630, alt: "TeknikalID" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "TeknikalID — Analisa Teknikal Saham IDX",
    description: "Platform analisa teknikal untuk trader Indonesia — saham IDX dan aset lainnya. Chart real-time, indikator RSI/MACD, dan screener untuk 956+ saham IDX.",
  },
  icons: { icon: "/favicon.ico", apple: "/apple-touch-icon.png" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const adsenseClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
  return (
    <html lang="id" className={cn("h-full", "antialiased", jakarta.variable, geistMono.variable, newsreader.variable, "font-sans")}>
      <body className="min-h-full flex flex-col bg-bg-primary text-text-primary">
        {/* AdSense loader — ads-2026-11-26-01 (script owner, async + anonymous).
            Loader SAJA (bukan auto-ads). Slot iklan manual dikelola AdSlot;
            kalau env kosong, script tidak dirender = nol permintaan pihak ketiga. */}
        {adsenseClient && (
          <script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClient}`}
            crossOrigin="anonymous"
          />
        )}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:bg-text-primary focus:text-white focus:px-4 focus:py-2 focus:rounded-md focus:text-sm"
        >
          Skip to content
        </a>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Organization",
                  name: "TeknikalID",
                  url: SITE_URL,
                  logo: `${SITE_URL}/logo.png`,
                  description: "Analisa teknikal untuk trader Indonesia — saham IDX dan aset lainnya. Chart interaktif, indikator RSI MACD Bollinger Bands, screener, dan komunitas trader Indonesia.",
                },
                {
                  "@type": "WebSite",
                  name: "TeknikalID",
                  url: SITE_URL,
                  potentialAction: {
                    "@type": "SearchAction",
                    target: {
                      "@type": "EntryPoint",
                      urlTemplate: `${SITE_URL}/stocks?q={search_term_string}`,
                    },
                    "query-input": "required name=search_term_string",
                  },
                },
              ],
            }),
          }}
        />
        <QueryProvider>
          <AuthProvider>
            <SocketProvider>
              <TooltipProvider>
                <SiteAnnouncementBanner />
                <main id="main-content" className="flex-1 flex flex-col">{children}</main>
              </TooltipProvider>
            </SocketProvider>
          </AuthProvider>
        </QueryProvider>
        <EngagementInstrument />
      </body>
    </html>
  );
}
