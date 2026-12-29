import Link from "next/link";
import { LostCrawlerArt } from "@/components/seo/art";
import { SiteFooter } from "@/components/seo/site-footer";
import { SiteHeader } from "@/components/seo/site-header";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="content" className="wrap grid min-h-[85svh] items-center gap-12 pt-28 pb-20 lg:grid-cols-2">
        <div>
          <h1 className="h1">This page doesn&apos;t exist</h1>
          <p className="mt-5 max-w-md text-lg">The link may be old, or the address has a typo.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg"><Link href="/">Go to the home page</Link></Button>
            <Button asChild size="lg" variant="outline"><Link href="/tools">See all tools</Link></Button>
          </div>
        </div>
        <LostCrawlerArt className="mx-auto w-full max-w-md" />
      </main>
      <SiteFooter />
    </>
  );
}
