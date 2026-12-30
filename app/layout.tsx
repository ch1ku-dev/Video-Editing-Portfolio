import type { Metadata } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { CustomCursor } from "@/components/custom-cursor";
import { Navbar } from "@/components/navbar";
import { NoiseOverlay } from "@/components/noise-overlay";
import { PixelRippleLayer } from "@/components/pixel-ripple-layer";
import { SiteFooter } from "@/components/site-footer";
import { SiteIntro } from "@/components/site-intro";
import { THEME_INIT_SCRIPT } from "@/components/theme-config";
import { UnifiedAsciiBackground } from "@/components/unified-ascii-background";
import "./globals.css";
import "./portfolio.css";
import "./studio.css";

const clashDisplay = localFont({
  src: "../public/fonts/ClashDisplay-Bold.woff2",
  weight: "700",
  style: "normal",
  display: "swap",
  variable: "--font-clash-display",
});

const instrumentSerif = localFont({
  src: "../public/fonts/InstrumentSerif-Italic.ttf",
  weight: "400",
  style: "italic",
  display: "swap",
  variable: "--font-instrument-serif",
});

const generalSans = localFont({
  src: "../public/fonts/GeneralSans-Medium.woff2",
  weight: "500",
  display: "swap",
  variable: "--font-general-sans",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://soumen-mandal.vercel.app"),
  title: {
    default: "Soumen Mandal — Video Editor & Motion Designer",
    template: "%s | Soumen Mandal",
  },
  description:
    "Video Editor & Motion Designer crafting high-retention edits, documentary reels, and clean motion graphics.",
  icons: {
    icon: [{ url: "/logo.png", type: "image/png", sizes: "512x512" }],
    shortcut: "/logo.png",
    apple: [{ url: "/logo.png", type: "image/png", sizes: "512x512" }],
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: "Soumen Mandal",
    title: "Soumen Mandal — Video Editor & Motion Designer",
    description:
      "Video Editor & Motion Designer crafting high-retention edits, documentary reels, and clean motion graphics.",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Soumen Mandal — Video Editor & Motion Designer",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Soumen Mandal — Video Editor & Motion Designer",
    description:
      "Video Editor & Motion Designer crafting high-retention edits, documentary reels, and clean motion graphics.",
    images: ["/og-image.jpg"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script
          id="sm-theme-init"
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
      </head>
      <body
        className={`min-h-full flex flex-col ${clashDisplay.variable} ${instrumentSerif.variable} ${generalSans.variable}`}
      >
        <UnifiedAsciiBackground />
        <PixelRippleLayer />
        <SiteIntro />
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <Navbar />
        <main id="main" className="grow" tabIndex={-1}>
          {children}
        </main>
        <SiteFooter />
        <CustomCursor />
        <NoiseOverlay />
        <Analytics />
      </body>
    </html>
  );
}
