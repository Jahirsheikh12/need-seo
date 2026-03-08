import type { Metadata } from "next";
import { Space_Grotesk, IBM_Plex_Mono } from "next/font/google";
import Link from "next/link";
import { ThemeProvider } from "next-themes";
import "./globals.css";
import { SiteHeader } from "@/components/seo/site-header";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-ibm-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: "My SEO Platform",
  description: "Production-ready SEO auditing and AI optimization platform",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${spaceGrotesk.variable} ${plexMono.variable} bg-background antialiased`}>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {/* Global dot grid background */}
          <div className="dot-grid pointer-events-none fixed inset-0 -z-20 opacity-50" />

          {/* Subtle gradient blobs */}
          <div className="pointer-events-none fixed -z-10 inset-0 overflow-hidden">
            <div className="absolute -top-40 -right-40 h-[600px] w-[600px] rounded-full bg-emerald-500/[0.04] blur-[100px]" />
            <div className="absolute top-1/2 -left-40 h-[500px] w-[500px] rounded-full bg-cyan-500/[0.03] blur-[100px]" />
          </div>

          <SiteHeader />
          <main className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6 lg:px-8">
            {children}
          </main>

          <footer className="border-t border-border">
            <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
              <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-sm font-bold text-foreground">My SEO</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Production-grade SEO auditing platform with AI-powered insights.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">Product</p>
                  <ul className="mt-3 space-y-2">
                    <li><Link href="/dashboard" className="text-sm text-muted-foreground transition-colors hover:text-primary">Dashboard</Link></li>
                    <li><Link href="/pricing" className="text-sm text-muted-foreground transition-colors hover:text-primary">Pricing</Link></li>
                    <li><Link href="/ai-suite" className="text-sm text-muted-foreground transition-colors hover:text-primary">AI Suite</Link></li>
                  </ul>
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">Legal</p>
                  <ul className="mt-3 space-y-2">
                    <li><Link href="/privacy" className="text-sm text-muted-foreground transition-colors hover:text-primary">Privacy</Link></li>
                    <li><Link href="/terms" className="text-sm text-muted-foreground transition-colors hover:text-primary">Terms</Link></li>
                  </ul>
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">Tools</p>
                  <ul className="mt-3 space-y-2">
                    <li><Link href="/schema" className="text-sm text-muted-foreground transition-colors hover:text-primary">Schema Generator</Link></li>
                    <li><Link href="/meta-tags" className="text-sm text-muted-foreground transition-colors hover:text-primary">Meta Tags</Link></li>
                    <li><Link href="/sitemap-generator" className="text-sm text-muted-foreground transition-colors hover:text-primary">Sitemap</Link></li>
                  </ul>
                </div>
              </div>
              <div className="mt-8 border-t border-border pt-6 text-center text-xs text-muted-foreground">
                &copy; {new Date().getFullYear()} My SEO Platform. All rights reserved.
              </div>
            </div>
            {/* Large fading brand name */}
            <div className="overflow-hidden text-center -mt-4 pb-0">
              <p className="footer-brand">MY SEO</p>
            </div>
          </footer>
        </ThemeProvider>
      </body>
    </html>
  );
}
