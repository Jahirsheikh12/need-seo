import type { Metadata } from "next";
import { Plus_Jakarta_Sans, IBM_Plex_Mono } from "next/font/google";
import Link from "next/link";
import { ThemeProvider } from "next-themes";
import "./globals.css";
import { Reveal } from "@/components/seo/motion";
import { SiteHeader } from "@/components/seo/site-header";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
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

const FOOTER_LINKS: { title: string; links: [href: string, label: string][] }[] = [
  { title: "Product", links: [["/dashboard", "Dashboard"], ["/pricing", "Pricing"], ["/ai-suite", "AI Suite"]] },
  { title: "Tools", links: [["/schema", "Schema Generator"], ["/meta-tags", "Meta Tags"], ["/sitemap-generator", "Sitemap"]] },
  { title: "Legal", links: [["/privacy", "Privacy"], ["/terms", "Terms"]] },
];

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${jakarta.variable} ${plexMono.variable}`} suppressHydrationWarning>
      <body className="bg-background antialiased">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <div aria-hidden className="dot-grid pointer-events-none fixed inset-0 -z-10" />

          <SiteHeader />
          <main className="mx-auto w-full max-w-6xl px-4 pb-24 sm:px-6 lg:px-8">
            {children}
          </main>

          <footer className="overflow-hidden border-t border-border bg-card">
            <div className="mx-auto max-w-6xl px-4 pt-14 sm:px-6 lg:px-8">
              <div className="grid grid-cols-2 gap-10 lg:grid-cols-[2fr_1fr_1fr_1fr]">
                <div className="col-span-2 max-w-xs lg:col-span-1">
                  <p className="text-lg font-bold tracking-tight">My SEO</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Production-grade SEO auditing platform with AI-powered insights.
                  </p>
                </div>
                {FOOTER_LINKS.map(({ title, links }) => (
                  <div key={title}>
                    <p className="text-sm font-semibold">{title}</p>
                    <ul className="mt-3 space-y-1">
                      {links.map(([href, label]) => (
                        <li key={href}>
                          <Link href={href} className="group inline-flex items-center py-1 text-sm text-muted-foreground transition-colors hover:text-foreground">
                            <span className="bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_1px] bg-[position:0_100%] bg-no-repeat transition-[background-size] duration-300 ease-settle group-hover:bg-[length:100%_1px]">{label}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <p className="mt-12 text-xs text-muted-foreground">
                &copy; {new Date().getFullYear()} My SEO Platform. All rights reserved.
              </p>
            </div>
            <Reveal replay aria-hidden className="mt-8 select-none">
              <p className="footer-brand -mb-[0.1em] flex justify-center whitespace-pre">
                {"MY SEO".split("").map((letter, i) => (
                  <span key={i} className="m-rise" style={{ "--d": `${i * 60}ms`, "--rise": "60%" } as React.CSSProperties}>{letter}</span>
                ))}
              </p>
            </Reveal>
          </footer>
        </ThemeProvider>
      </body>
    </html>
  );
}
