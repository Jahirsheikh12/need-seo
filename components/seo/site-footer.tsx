import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/seo/logo";
import { TOOL_GROUPS } from "@/components/seo/tool-nav";
import { Button } from "@/components/ui/button";

/** `closing` adds the last call to action, which the home page ends on. */
export function SiteFooter({ closing = false }: { closing?: boolean }) {
  return (
    <footer className={closing ? "closing screen dark flex flex-col bg-night text-foreground" : "dark bg-night py-16 text-foreground"}>
      <div className="wrap flex flex-1 flex-col justify-between gap-16">
        {closing ? (
          <div>
            <h2 className="h2 max-w-3xl">See what to fix on your page</h2>
            <p className="mt-4 text-lg text-muted-foreground">Three audits a month are free. You don&apos;t need an account.</p>
            <Button asChild className="mt-8 h-14 w-full text-lg sm:h-22 sm:font-display sm:text-3xl sm:font-normal">
              <Link href="#audit">Audit a page <ArrowRight className="sm:size-7" /></Link>
            </Button>
          </div>
        ) : null}
        <div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-12">
            <div className="col-span-2 lg:col-span-4"><Logo className="text-2xl" /></div>
            {TOOL_GROUPS.map(({ title, tools }) => (
              <div key={title} className="lg:col-span-2">
                <p className="text-sm text-muted-foreground">{title}</p>
                <ul className="mt-2">
                  {tools.map(({ slug, label }) => (
                    <li key={slug}><Link href={`/${slug}`} className="inline-flex min-h-11 items-center lg:min-h-8"><span className="draw">{label}</span></Link></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap items-center gap-x-6 border-t pt-4 text-sm text-muted-foreground">
            <p className="mr-auto py-3">© {new Date().getFullYear()} My SEO</p>
            {[["/pricing", "Pricing"], ["/privacy", "Privacy"], ["/terms", "Terms"]].map(([href, label]) => (
              <Link key={href} href={href} className="inline-flex min-h-11 min-w-11 items-center justify-end"><span className="draw">{label}</span></Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
